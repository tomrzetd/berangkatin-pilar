import {loadRijalTerrain,placeRijalTerrain} from '../../../core/world/rijal-assets.mjs';
import {make125ZR,licensePlate,VEHICLE_PROFILES} from '../../../core/world/vehicles.mjs';
import {wetRoad} from '../../../core/world/weather.mjs';
import {createAnimal,SPECIES} from '../../../core/world/wildlife.mjs';
import {worldAssetURL} from '../../../core/world/assets.mjs';
import * as THREE from 'three';
import {createVehicle,clearAssists,enableAutonomy,stepVehicle,wheelAngles,stoppingDistance,safeCurveSpeed,isAutonomous,obstacleDistance,predictTrajectory} from './vehicle-core.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {Sky} from 'three/addons/objects/Sky.js';
import * as Blockly from 'blockly';
import 'blockly/blocks';
import * as En from 'blockly/msg/en';
Blockly.setLocale(En);
const $=id=>document.getElementById(id), clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}, V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
let seed=77642;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const hash=(x,z)=>{let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
function noise(x,z){let xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi;xf=xf*xf*(3-2*xf);zf=zf*zf*(3-2*zf);return lerp(lerp(hash(xi,zi),hash(xi+1,zi),xf),lerp(hash(xi,zi+1),hash(xi+1,zi+1),xf),zf)}
function fbm(x,z){let v=0,a=.55;for(let i=0;i<5;i++){v+=a*noise(x,z);x=x*2.08+9;z=z*2.08-4;a*=.49}return v}
const roadX=d=>34*(1-Math.cos((d-32)/55))+55*Math.sin(d/260)+12*Math.sin((d-80)/112);
const roadY=d=>48+.012*d+4.2*Math.sin(d/190)+1.4*Math.sin(d/75);
const roadDx=d=>(roadX(d+.2)-roadX(d-.2))/.4;
const roadPoint=(d,l=0)=>{const dx=roadDx(d),q=Math.sqrt(1+dx*dx);return V(roadX(d)+l/q,roadY(d),-d+l*dx/q)};
const ROAD_END=1760, HALF=3.8;
const routeArc=[0];for(let d=1;d<=ROAD_END;d++){const p=roadPoint(d),b=roadPoint(d-1);routeArc.push(routeArc.at(-1)+p.distanceTo(b))}
const TOTAL=routeArc.at(-1);
function routeD(s){s=clamp(s,0,TOTAL);let lo=0,hi=routeArc.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(routeArc[m]<s)lo=m;else hi=m}return lo+(s-routeArc[lo])/Math.max(.001,routeArc[hi]-routeArc[lo])}
function terrain(x,z){return terrainV2(x,z)}
// Visual benchmark 0.2: asset-driven vegetation, continuous road cross-section,
// atmospheric terrain, and distance-streamed 3D foliage.
// Regional relief: sculpt the immediate hillside separately from distant
// volcanic ridgelines. The shoulder is continuous with the road grade.
function terrainV2(x,z){
 const d=-z,off=x-roadX(d),r=Math.abs(off);
 const mound=(cx,cz,rx,rz,h)=>h*Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
 const dx=x-820,dz=z+2490,reach=Math.hypot(dx/1.12,dz),theta=Math.atan2(dz,dx);
 const volcanic=920*Math.exp(-Math.pow(reach/780,1.54))+160*Math.exp(-Math.pow(reach/310,2));
 const radial=(fbm(Math.cos(theta)*9+3,Math.sin(theta)*9+1)-.44)*235*Math.sin(Math.PI*clamp(reach/1450,0,1));
 const erosion=(fbm(x/190,z/190)-.48)*68+(fbm(x/47,z/47)-.49)*12;
 const far=36+volcanic+radial+erosion+mound(-610,-940,400,720,135)+mound(440,-1080,280,510,76)+mound(-1220,-2310,660,920,400)+mound(1550,-1820,510,730,206)+mound(145,-460,240,385,42);
 const side=off<0?1:-.58,foothill=side*(18+12*noise(d/170,5))*smooth(6,86,r)+(noise(x/23,z/23)-.5)*2.4*smooth(6,17,r);
 const near=roadY(d)-.025+foothill;
 const corridor=smooth(-180,-100,d)*(1-smooth(ROAD_END+90,ROAD_END+260,d));
 return lerp(far,lerp(near,far,smooth(65,260,r)),corridor);
}
function makeTerrainV2(mat){
 // One continuous adaptive cross-section. No overlapping coarse/fine
 // terrain tiles or terrain below the active road surface.
 const ds=[];for(let d=-700;d<-120;d+=22)ds.push(d);
 for(let d=-120;d<=1900;d+=4.2)ds.push(d);
 for(let d=1900;d<=3900;d+=31)ds.push(d);
 const ls=[5.46];for(let l=7;l<42;l+=2.1)ls.push(l);
 for(let l=42;l<120;l+=7)ls.push(l);
 for(let l=120;l<450;l+=18)ls.push(l);
 for(let l=450;l<=2700;l+=64)ls.push(l);
 const col=new THREE.Color(),colorAt=(x,z,y)=>{
 const d=-z,off=Math.abs(x-roadX(d)),n=fbm(x/120,z/120),m=fbm(x/24,z/24);
 const forest=smooth(22,100,off)*smooth(.36,.62,n);
 const upland=smooth(130,540,y);
 const lush=new THREE.Color().setRGB(.60+n*.13,.81+n*.11,.51+m*.13);
 const dark=new THREE.Color().setRGB(.26+m*.22,.45+m*.20,.25+m*.15);
 col.copy(lush).lerp(dark,Math.max(forest,upland)*.82);
 // Narrow earth verges; cultivate the lower foothills in contour bands.
 const tea=(1-smooth(55,100,off))*smooth(12,18,off)*smooth(.32,.53,noise(d/125,off/110));
 const stripe=.5+.5*Math.cos((off+2.3*Math.sin(d/35))*2.0);
 col.lerp(new THREE.Color().setRGB(.27+stripe*.10,.47+stripe*.13,.22+stripe*.07),tea*.52);
 return col;};
 function geo(p,u,c,index){let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(index);g.computeVertexNormals();let m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m)}
 for(let sign of [-1,1]){
 const p=[],u=[],c=[],ind=[],cols=ls.length;
 for(let r=0;r<ds.length;r++){const d=ds[r];
  for(let j=0;j<cols;j++){let l=sign*ls[j],pt=roadPoint(d,l),blend=smooth(10,42,Math.abs(l));pt.x=lerp(pt.x,roadX(d)+l,blend);pt.z=lerp(pt.z,-d,blend);
   let groundY=terrain(pt.x,pt.z),edgeMask=smooth(-130,-95,d)*(1-smooth(ROAD_END+95,ROAD_END+180,d));let y=lerp(groundY,lerp(pt.y-.015,groundY,smooth(5.46,10,Math.abs(l))),edgeMask);p.push(pt.x,y,pt.z);u.push(pt.x/3.5,pt.z/3.5);let cc=colorAt(pt.x,pt.z,y);c.push(cc.r,cc.g,cc.b)}
   if(r)for(let j=0;j<cols-1;j++){let a=(r-1)*cols+j;if(sign>0)ind.push(a,a+1,a+cols,a+1,a+cols+1,a+cols);else ind.push(a,a+cols,a+1,a+1,a+cols,a+cols+1)}
 }
 geo(p,u,c,ind)
 }
 // Continue the valley floor behind and after the drivable segment.
 for(const [end1,end2] of [[-700,-95],[ROAD_END+95,3900]]) {
 const p=[],u=[],c=[],ind=[];let r=0;for(let d=end1;d<=end2+0.01;d+=2.8,r++){for(let l of [-5.46,5.46]){let pt=roadPoint(d,l),edgeMask=smooth(-130,-95,d)*(1-smooth(ROAD_END+95,ROAD_END+180,d)),y=lerp(terrain(pt.x,pt.z),pt.y-.015,edgeMask);p.push(pt.x,y,pt.z);u.push(pt.x/3.5,pt.z/3.5);let cc=colorAt(pt.x,pt.z,y);c.push(cc.r,cc.g,cc.b)}if(r){let j=(r-1)*2;ind.push(j,j+1,j+2,j+1,j+3,j+2)}}geo(p,u,c,ind)
 }
}
function makeRoadSurface(mat){
 let p=[],uv=[],col=[],idx=[],cols=17;
 for(let d=-95,r=0;d<=ROAD_END+96;d+=1.2,r++){
  for(let j=0;j<cols;j++){
   let l=lerp(-3.86,3.86,j/(cols-1)),pt=roadPoint(d,l);p.push(pt.x,pt.y+.045,pt.z);uv.push((l+3.86)/2.4,d/2.4);
   const edge=smooth(2.9,3.86,Math.abs(l)), tracks=Math.exp(-(((Math.abs(l)-.85)/.38)**2))+Math.exp(-(((Math.abs(l)-2.65)/.4)**2));
   const v=.96+edge*.12-tracks*.075+(noise(d/12,l/2)-.5)*.045;col.push(v,v,v*.985)
  }
  if(r)for(let j=0;j<cols-1;j++){let a=(r-1)*cols+j;idx.push(a,a+1,a+cols,a+1,a+cols+1,a+cols)}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m
}
// Every specimen below comes from a real textured glTF model. Geometry is
// normalized per variant, not approximated with cones/spheres.
const vegPools=[];
function modelVariants(gltf,type){
 gltf.scene.updateMatrixWorld(true);
 const groups=type==='tree'?[gltf.scene]:gltf.scene.children;
 return groups.map(group=>{
  const box=new THREE.Box3().setFromObject(group);const size=box.getSize(V());const center=box.getCenter(V());
  if(!Number.isFinite(size.y)||size.y<.005)return null;
  const origin=V(type==='tree'?0:center.x,box.min.y,type==='tree'?0:center.z);
  const parts=[];
  group.traverse(o=>{if(!o.isMesh)return;
   const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.translate(-origin.x,-origin.y,-origin.z);g.computeBoundingBox();
   const m=o.material.clone();
   m.roughness=clamp(m.roughness||.9,.6,1);m.metalness=0;
   // Correct alpha-mode depth ordering, and softly lift foliage in shaded faces.
   if(type!=='rock'){m.side=THREE.DoubleSide;if(m.alphaTest>0||m.transparent){m.transparent=false;m.alphaTest=type==='tree'?.30:.40;m.depthWrite=true;m.alphaToCoverage=true}
   if(m.name.toLowerCase().includes('leaves')||['grass','fern','shrub','hedge'].includes(type)){m.emissive.set(0x1b350c);m.emissiveIntensity=.16;}
   }
   parts.push({g,m})
  });return {parts,height:size.y, width:Math.max(size.x,size.z),origin}
 }).filter(Boolean)
}
function makePool(variants,entries,type,radius,max,shadow){
 // Dynamic near tier: only nearby specimens can consume mesh triangles.
 const pools=variants.map(()=>[]), mats=V(), q=new THREE.Quaternion(), scale=V();
 for(let i=0;i<variants.length;i++){
  const cap=Math.min(max,entries.filter(e=>e.i===i).length)||1;
  for(const part of variants[i].parts){
   const mesh=new THREE.InstancedMesh(part.g,part.m,cap);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=shadow;mesh.receiveShadow=true;scene.add(mesh);pools[i].push({mesh,cap});
  }
 }
 const p={variants,entries,type,radius,max,pools,shadow};vegPools.push(p);return p
}
function updateVegetation(){
 const p=root?.position??roadPoint(routeD(state.s));const tier=quality==='high'?1:quality==='balanced'?.58:.22;
 for(const group of vegPools){const {entries,pools,variants,type,radius,max}=group;
 const cap=type==='tree'?(quality==='high'?12:quality==='balanced'?5:1):Math.max(1,Math.round(max*tier));const reach=type==='tree'?(quality==='high'?135:quality==='balanced'?80:52):radius*(quality==='low'?.56:tier);const active=entries.map(e=>({e,d:(e.x-p.x)**2+(e.z-p.z)**2})).filter(x=>x.d<reach*reach).sort((a,b)=>a.d-b.d).slice(0,cap);
 const counters=variants.map(()=>0);
 for(const {e} of active){let i=e.i,items=pools[i];if(!items.length||counters[i]>=items[0].cap)continue;let v=variants[i],f=e.h/v.height;
 dummy.position.set(e.x,e.y,e.z);dummy.rotation.set(0,e.ry,0);dummy.scale.set(f*e.sx,f,f*e.sz);dummy.updateMatrix();
 const c=e.tint;for(const {mesh} of items){mesh.setMatrixAt(counters[i],dummy.matrix);mesh.setColorAt(counters[i],c)}counters[i]++;
 }
 for(let i=0;i<pools.length;i++)for(const {mesh} of pools[i]){mesh.count=counters[i];mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
 if(group.type==='tree'&&group.billboard){
  group.billboard.count=quality==='low'?Math.ceil(group.entries.length*.48):quality==='balanced'?Math.ceil(group.entries.length*.76):group.entries.length;const used=new Set(active.map(x=>x.e));let changed=false;
  for(const e of group.activeCards)if(!used.has(e)){
    dummy.position.set(e.x,e.y,e.z);dummy.rotation.set(0,e.ry,0);dummy.scale.set(e.h*e.sx,e.h,e.h*e.sz);dummy.updateMatrix();
    const index=group.cardIndices.get(e);group.billboard.setMatrixAt(index,dummy.matrix);group.billboard.instanceMatrix.addUpdateRange(index*16,16);changed=true;
  }
  for(const e of used)if(!group.activeCards.has(e)){
    dummy.position.set(e.x,e.y,e.z);dummy.rotation.set(0,e.ry,0);dummy.scale.set(0,0,0);dummy.updateMatrix();
    const index=group.cardIndices.get(e);group.billboard.setMatrixAt(index,dummy.matrix);group.billboard.instanceMatrix.addUpdateRange(index*16,16);changed=true;
  }
  if(changed)group.billboard.instanceMatrix.needsUpdate=true;group.activeCards=used;
 }
 }
}
function vegetationLayout(counts){
 let entries={tree:[],fern:[],grass:[],shrub:[],hedge:[],rock:[],banana:[]};const c=new THREE.Color();
 function push(k,x,z,h,ry=rnd()*Math.PI*2,sx=.86+rnd()*.26,sz=.86+rnd()*.26,variant=null){
  const i=variant===null?Math.floor(rnd()*counts[k]):variant%counts[k];c.setRGB(.77+rnd()*.22,.82+rnd()*.18,.73+rnd()*.25);
  entries[k].push({x,z,y:terrain(x,z),h,ry,sx,sz,i,tint:c.clone()});
 }
 function roadsidePlant(k,d,l,h,sx=1,sz=1,i=null){const p=roadPoint(d,l);push(k,p.x,p.z,h,rnd()*6.283,sx,sz,i)}
 // Hero view: varied silhouettes on either side of a deliberately open valley.
 for(const [d,l,h] of [[19,-12.5,10.2],[40,15,12.7],[72,-18,9.3],[109,27,13.2],[156,-18,9.8],[194,18,12]]){
  roadsidePlant('tree',d,l,h,1.27,1.14);
 }
 for(let k=0;k<390;k++){const d=-70+rnd()*1930,l=(rnd()<.53?-1:1)*(21+Math.pow(rnd(),1.4)*105);
  if(d<220&&Math.abs(l)<32||noise(d/130,l/90)<.39)continue;
  roadsidePlant('tree',d,l,7+rnd()*7,.9+rnd()*.43,.9+rnd()*.35);
 }
 // Clustered cover on distant ridges, not individually spaced lollipop trees.
 for(let k=0;k<22000;k++){let x=-1550+rnd()*3700,z=-200-rnd()*3100,d=-z,off=Math.abs(x-roadX(d)),y=terrain(x,z),cover=fbm(x/140,z/140);
  if(off<75||y>630||cover<.38||rnd()>(.42+cover*.65))continue;
  push('tree',x,z,8+rnd()*15,rnd()*6.28,1.15+rnd()*.50,1.15+rnd()*.4);
 }
 // Tea plantation rows follow the contours: low interlocking leaf masses.
 for(let d=-45;d<ROAD_END;d+=1.65){
  for(const side of [-1,1]){
   if(d>230&&noise(d/100,side+6)<.40)continue;
   for(let j=0;j<9;j++){const l=side*(12+j*3.65+1.25*Math.sin(d/46+j*.11));if(side===1&&d<95&&j<3)continue;
    if(d>200&&noise(d/36,j+8)<.26)continue;const p=roadPoint(d,l);
    push('hedge',p.x,p.z,.82+rnd()*.28,Math.atan2(roadDx(d),-1)+rnd()*.28,1.45+rnd()*.18,1.36+rnd()*.27);
   }
  }
 }
 // Banana and ferns cluster at humid margins and beside the farm shelter.
 for(const [d,l] of [[18,-7.7],[26,8.7],[38,10.9],[56,-10],[71,8.4],[93,12.5],[135,-9.5],[162,11]])for(let i=0;i<3;i++)
  roadsidePlant('banana',d+i*1.6,l+(rnd()-.5)*1.6,2.1+rnd()*1.8);
 for(let k=0;k<155;k++){const d=112+rnd()*1650,l=(rnd()<.5?-1:1)*(8+rnd()*9);if(noise(d/100,l)<.49)continue;roadsidePlant('banana',d,l,2+rnd()*2);}
 for(let k=0;k<4400;k++){let d=-65+rnd()*1900,l=(rnd()<.5?-1:1)*(5.65+Math.pow(rnd(),1.9)*13);let type=rnd()<.73?'grass':rnd()<.68?'fern':'shrub';roadsidePlant(type,d,l,type==='grass'?.26+rnd()*.49:type==='fern'?.5+rnd()*.65:.8+rnd()*.8)}
 for(let k=0;k<560;k++){let d=-12+rnd()*135,l=(rnd()<.5?-1:1)*(5.5+rnd()*5.4);roadsidePlant(k%4?'grass':'fern',d,l,k%4?.26+rnd()*.5:.6+rnd()*.5)}
 for(let k=0;k<250;k++)roadsidePlant('rock',-70+rnd()*1900,(rnd()<.5?-1:1)*(6+rnd()*4),.13+rnd()*.48);
 return entries;
}
// Original tropical plant asset, with curved ribbed and torn banana leaves.
// Texture is authored from vein geometry and fine pigment variation.
function bananaVariants(){
 const cn=document.createElement('canvas');cn.width=256;cn.height=512;const cx=cn.getContext('2d');
 const g=cx.createLinearGradient(0,0,256,0);g.addColorStop(0,'#315b1f');g.addColorStop(.45,'#668a2b');g.addColorStop(.5,'#a2a65a');g.addColorStop(.55,'#587b28');g.addColorStop(1,'#294b1d');cx.fillStyle=g;cx.fillRect(0,0,256,512);
 for(let j=0;j<54;j++){const y=512*j/54;cx.strokeStyle=j%3?'#95a44e77':'#233e1d8c';cx.lineWidth=j%3?.65:1.1;cx.beginPath();cx.moveTo(127,y);cx.quadraticCurveTo(65,y+14,0,y+43);cx.moveTo(128,y);cx.quadraticCurveTo(180,y+10,256,y+43);cx.stroke()}
 const im=cx.getImageData(0,0,256,512);for(let j=0;j<im.data.length;j+=4){let d=(rnd()-.5)*15;im.data[j]+=d;im.data[j+1]+=d;im.data[j+2]+=d}cx.putImageData(im,0,0);
 const t=new THREE.CanvasTexture(cn);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
 const leaf=new THREE.MeshStandardMaterial({map:t,roughness:.72,side:THREE.DoubleSide,emissive:0x17270b,emissiveIntensity:.2});
 const stem=new THREE.MeshStandardMaterial({color:0x8d9051,roughness:.92});
 const vars=[];for(let v=0;v<3;v++){
 let pos=[],uv=[],idx=[];
 for(let n=0;n<11;n++){
  const a=n*2.399+v*.87,base=.91+n*.065,len=.9+rnd()*.78,angle=.45+rnd()*.47,wide=.21+rnd()*.19;
  const start=pos.length/3;for(let j=0;j<=16;j++){let t=j/16,w=wide*Math.pow(Math.sin(Math.PI*t),.73);if(j%4===2)w*=.76;let l=len*t,y=base+Math.sin(t*2.38)*angle-.29*t*t;
   for(let k=0;k<=4;k++){let b=(k-2)/2,xx=l*Math.cos(a)-b*w*Math.sin(a),zz=l*Math.sin(a)+b*w*Math.cos(a);pos.push(xx,y-.13*Math.abs(b)*Math.sin(t*Math.PI)+.025*Math.sin(j*2.1+k)*Math.abs(b),zz);uv.push(k/4,1-t)}
   if(j)for(let k=0;k<4;k++){let q=start+(j-1)*5+k;idx.push(q,q+5,q+1,q+1,q+5,q+6)}
  }
 }
 const leafGeo=new THREE.BufferGeometry();leafGeo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));leafGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));leafGeo.setIndex(idx);leafGeo.computeVertexNormals();leafGeo.computeBoundingBox();
 const st=new THREE.CylinderGeometry(.065,.115,1.39,12);st.translate(0,.695,0);vars.push({height:leafGeo.boundingBox.max.y,width:3,parts:[{g:leafGeo,m:leaf},{g:st,m:stem}]});
 }return vars;
}
// Authored tea hedge mesh: irregular low clipped crown with individual
// curved, pointed leaves and shaded branch interior (no sphere-only bushes).
function grassTuft(){
 const p=[],c=[],ix=[],mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide});const co=new THREE.Color();
 for(let n=0;n<36;n++){const a=rnd()*6.283,h=.26+rnd()*.45,w=.009+rnd()*.019,lean=.05+rnd()*.25,ox=(rnd()-.5)*.20,oz=(rnd()-.5)*.20,q=p.length/3;
  for(let j=0;j<=4;j++){let t=j/4,l=lean*t*t,b=w*(1-t*.94);for(let side of [-1,1]){p.push(ox+Math.cos(a)*l-Math.sin(a)*b*side,h*t*(1-.18*t*t),oz+Math.sin(a)*l+Math.cos(a)*b*side);co.setRGB(.075+t*.09,.143+t*.14,.024+t*.033).multiplyScalar(.80+rnd()*.3);c.push(co.r,co.g,co.b)}if(j){let k=q+(j-1)*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingBox();return {height:g.boundingBox.max.y,width:.7,parts:[{g,m:mat}]};
}
function teaVariants(){
 const variants=[],leafMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,side:THREE.DoubleSide,emissive:0x152c07,emissiveIntensity:.13});
 for(let v=0;v<3;v++){
 const p=[],c=[],ids=[];const color=new THREE.Color();
 const crownY=.63;const rX=.69,rZ=.62;function crown(x,z){return .43+.38*Math.sqrt(Math.max(0,1-(x/rX)**2-(z/rZ)**2))+.035*Math.sin(x*12+v)*Math.cos(z*8);}
 // Inner leaf mass with texture-like color microvariation.
 const fill=new THREE.IcosahedronGeometry(1,4);const pa=fill.attributes.position,cols=new Float32Array(pa.count*3);
 for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),l=1+.045*Math.sin(17*x+7*z+v)*Math.cos(14*y+4*z);pa.setXYZ(i,x*rX*l,.40+y*.36*l,z*rZ*l);color.setRGB(.045+.035*rnd(),.11+.085*rnd(),.022+.02*rnd()).multiplyScalar(.7+.3*(y+1)*.5);cols.set([color.r,color.g,color.b],i*3)}
 fill.setAttribute('color',new THREE.BufferAttribute(cols,3));pa.needsUpdate=true;fill.computeVertexNormals();
 for(let i=0;i<275;i++){
  let angle=rnd()*Math.PI*2,rr=Math.sqrt(rnd()),x=Math.cos(angle)*rX*rr,z=Math.sin(angle)*rZ*rr,y=crown(x,z)-.025+rnd()*.085;
  if(i%5===0){rr=.94+rnd()*.08;x=Math.cos(angle)*rX*rr;z=Math.sin(angle)*rZ*rr;y=.28+rnd()*.30}
  const a=rnd()*6.283,size=.072+rnd()*.055,w=.025+rnd()*.021,tilt=(rnd()-.5)*.082,ax=Math.cos(a),az=Math.sin(a),bx=-az,bz=ax;const q=p.length/3;
  for(let [u,t,h] of [[-1,0,0],[-.28,-1,.014],[.52,-.7,.015],[1,0,tilt],[.52,.7,.015],[-.28,1,.014],[0,0,.035]]){
    p.push(x+ax*u*size+bx*t*w,y+h+u*tilt*.55,z+az*u*size+bz*t*w);
    color.setRGB(.043+rnd()*.045,.115+rnd()*.10,.021+rnd()*.026);c.push(color.r,color.g,color.b)
  }for(let j=0;j<6;j++)ids.push(q+j,q+(j+1)%6,q+6);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ids);g.computeVertexNormals();
 variants.push({height:.88,width:1.4,parts:[{g:fill,m:leafMat},{g,m:leafMat}]});
 }return variants;
}

async function rijalLandmarks(){
 const library=await loadRijalTerrain(asset),group=new THREE.Group();group.name='PILAR · bentang cadas Rizal';scene.add(group);
 // Fixed roadside outcrops. Put bases a little below terrain to avoid floating
 // or exposed flat bottoms. Nearest edge remains well outside the 7.6 m road.
 for(const [d,l,w,h,a,i] of [
  [62,-17,5.7,2.4,.42,0],[108,16,4.2,2.05,1.9,1],
  [190,-24,8.2,3.6,2.5,0],[278,20,5.3,2.6,.8,1],
  [388,-22,6.8,3.1,.1,0],[510,18,4.5,2.3,1.4,1],
  [620,-32,11,5.2,2.1,0],[740,22,6.5,3.8,3.1,1],
  [960,-26,8.5,4.2,.9,0],[1130,25,6.7,3.4,1.5,1],
  [1320,-31,10,4.6,2.8,0],[1520,18,5.2,2.8,1.8,1]
 ]){
  const p=roadPoint(d,l),y=terrain(p.x,p.z)-h*.18;
  const o=placeRijalTerrain(library,i?'cadas2.glb':'cadas.glb',p.x,y,p.z,w,h,a);if(o)group.add(o);
 }
 // Fictional heritage diorama on a distant hill, not an identified Ciremai
 // historical site. Do not put a medieval castle into the mapped OSM city.
 const p=roadPoint(188,-116),base=terrain(p.x,p.z)-3.2;
 const fort=placeRijalTerrain(library,'benteng-old.glb',p.x,base,p.z,54,38,.68);
 if(fort){fort.name='Benteng tua · diorama fiktif Rizal';fort.userData.fictional=true;group.add(fort)}
}

async function vegetationV2(){
 const files={tree:'jacaranda-tree.glb',fern:'fern_02.glb',grass:'grass_medium_02.glb',shrub:'shrub_02.glb',rock:'rock_moss_set_01.glb'};
 const loader=new GLTFLoader(), variants={};
 await Promise.all(Object.entries(files).map(async ([name,file])=>{variants[name]=modelVariants(await loader.loadAsync(asset(file)),name)}));
 variants.banana=bananaVariants();variants.hedge=teaVariants();variants.grass.push(grassTuft(),grassTuft(),grassTuft());const counts=Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,v.length]));const entries=vegetationLayout(counts);
 const tree=makePool(variants.tree,entries.tree,'tree',145,17,true);
 // Three intersecting, photographic alpha cards are enough for far hillside
 // silhouettes. The card image is a rendered view of the same Poly Haven tree.
 const map=await new THREE.TextureLoader().loadAsync(asset('tree-impostor.png'));map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 const cardMat=new THREE.MeshBasicMaterial({map,alphaTest:.27,alphaToCoverage:true,transparent:false,side:THREE.DoubleSide,depthWrite:true,color:0xd8dfcb});
 const p=[],uv=[],idx=[];
 for(let i=0;i<3;i++){const a=i*Math.PI/3,x=Math.cos(a)*.61,z=Math.sin(a)*.61,k=p.length/3;
 // The render is cropped to its alpha bounds, so bottom anchors on terrain.
 p.push(-x,0,-z,x,0,z,-x,1,-z,x,1,z);uv.push(0,0,1,0,0,1,1,1);idx.push(k,k+1,k+2,k+1,k+3,k+2)}
 const card=new THREE.BufferGeometry();card.setAttribute('position',new THREE.Float32BufferAttribute(p,3));card.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));card.setIndex(idx);card.computeVertexNormals();
 const billboard=new THREE.InstancedMesh(card,cardMat,entries.tree.length);billboard.frustumCulled=false;billboard.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(billboard);tree.billboard=billboard;tree.cardIndices=new Map();tree.activeCards=new Set();
 for(let i=0;i<entries.tree.length;i++){const e=entries.tree[i];tree.cardIndices.set(e,i);dummy.position.set(e.x,e.y,e.z);dummy.rotation.set(0,e.ry,0);dummy.scale.set(e.h*e.sx,e.h,e.h*e.sz);dummy.updateMatrix();billboard.setMatrixAt(i,dummy.matrix);billboard.setColorAt(i,e.tint)}
 billboard.instanceMatrix.needsUpdate=true;billboard.instanceColor.needsUpdate=true;
 makePool(variants.fern,entries.fern,'fern',48,92,false);
 makePool(variants.grass,entries.grass,'grass',52,280,false);
 makePool(variants.shrub,entries.shrub,'shrub',64,84,false);
 makePool(variants.hedge,entries.hedge,'hedge',85,270,false);
 makePool(variants.rock,entries.rock,'rock',48,43,true);
 makePool(variants.banana,entries.banana,'banana',95,44,true);
 // Retain exact layout for inspector/QA and update at world load, then by
 // displacement; no millions of triangles are rendered for invisible plants.
 window.PILAR_VISUAL_LAYOUT={entries,counts};updateVegetation()
}

const assetData=$('pilar-assets')?JSON.parse($('pilar-assets').textContent):null;$('pilar-assets')?.remove();
const blobs={};function asset(name){if(!assetData)return worldAssetURL(name);if(!blobs[name]){const [mime,base]=assetData[name];const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(base):Uint8Array.from(atob(base),c=>c.charCodeAt(0));blobs[name]=URL.createObjectURL(new Blob([bytes],{type:mime}));delete assetData[name]}return blobs[name]}
const loadProgress=(v,t)=>{$('loadbar').style.width=v+'%';$('loadmsg').textContent=t};
let renderer,scene,camera,sun,sky,clouds,skyHDR,roadMat,roadNormal,model,root,bodyVisual,wheels=[],obstacle,marker,rainPoints,rainArray,worldReady=false;
let brakeLampMaterials=[],vega,vehicleType="car",roadMesh,wetFX,carShadow,aiRoute,animals=[],hazard=null,nextHazard=100,hazardClock=0,atmosphere="clear";
let quality='balanced', surface='dry', cameraMode=0, soundOn=false;
const MU={dry:.80,wet:.45,slip:.25}, WNAME={dry:'Kering',wet:'Basah',slip:'Licin'};
const state=createVehicle();
const keys=new Set();let last=performance.now(),frameN=0,lastFPS=last,frames=0,toastTimer=null,trial=null,records=[],telemetry=[],telAt=0,runner=null;
const cameraNames=['Chase','Bonnet','Windshield','Scenic'];
const obstacleS=routeArc[165]; const obstacleL=-1.8;
const objPos=V(),look=V(),tmp=V(),dir=V(),normal=V(),wheelAxis=V(1,0,0),wheelQ=new THREE.Quaternion(),steerQ=new THREE.Quaternion(),upAxis=V(0,1,0);const dummy=new THREE.Object3D();
function toast(t){$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('on'),2600)}
let qualityMode='auto',avgFrame=20,qualitySince=0,lastResizeSize='',renderDirty=true;
const compactDevice=()=>matchMedia('(pointer: coarse)').matches||innerWidth<=900;
function setQuality(q){
 qualityMode=q;quality=q==='auto'?(compactDevice()?'low':'high'):q;applyQuality();
}
function applyQuality(){
 if(!renderer||!sun)return;
 renderer.shadowMap.enabled=quality!=='low';renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const dim=quality==='high'?2048:1024;sun.shadow.mapSize.set(dim,dim);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
 qualitySince=performance.now();lastResizeSize='';renderDirty=true;resize();$('renderStatus').textContent='WebGL 2 · '+({high:'Detail',balanced:'Seimbang',low:'Ringan'}[quality]);
}
function resize(){
 if(!renderer||!camera)return;const w=$('scene').clientWidth,h=$('scene').clientHeight;if(!w||!h)return;
 const profile=quality==='high'?[1.5,2000000]:quality==='balanced'?[1.15,1100000]:[.90,550000];
 const dpr=Math.min(devicePixelRatio,profile[0],Math.sqrt(profile[1]/(w*h)));
 const sig=w+':'+h+':'+dpr;if(sig===lastResizeSize)return;lastResizeSize=sig;renderDirty=true;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 if(workspace&&$('code').classList.contains('active'))Blockly.svgResize(workspace);
}
async function tex(name,color=false){const t=await new THREE.TextureLoader().loadAsync(asset(name));if(color)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);return t}
function add(g,mat,pos,rot=0,scale=1){const m=new THREE.Mesh(g,mat);m.position.copy(pos);m.rotation.y=rot;m.scale.setScalar(scale);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m}
function ribbon(start,end,left,right,material,step=2,yoff=.012,uvScale=2){let p=[],uv=[],idx=[],n=Math.ceil((end-start)/step);for(let i=0;i<=n;i++){let d=lerp(start,end,i/n);for(const l of [left,right]){const pt=roadPoint(d,l);p.push(pt.x,pt.y+yoff,pt.z);uv.push((l-left)/uvScale, d/uvScale)}if(i<n){const j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,material);m.receiveShadow=true;scene.add(m);return m}
function instanced(geo,mat,entries,cast=true){const mesh=new THREE.InstancedMesh(geo,mat,entries.length);mesh.castShadow=cast;mesh.receiveShadow=true;for(let i=0;i<entries.length;i++){const e=entries[i];dummy.position.set(e.x,e.y,e.z);dummy.rotation.set(e.rx||0,e.ry||0,e.rz||0);dummy.scale.set(e.sx||1,e.sy||1,e.sz||1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(e.color)mesh.setColorAt(i,e.color)}mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);return mesh}
function roadside(){
 const metal=new THREE.MeshStandardMaterial({color:0x9baba8,roughness:.33,metalness:.74});
 const gray=new THREE.MeshStandardMaterial({color:0x75847d,roughness:.65});
 const paints=new THREE.MeshStandardMaterial({color:0xdfe6d6,roughness:.78});
 const black=new THREE.MeshStandardMaterial({color:0x17231e,roughness:.8});
 const orange=new THREE.MeshStandardMaterial({color:0xb75022,roughness:.45,emissive:0x411d07});
 const posts=[],rails=[],markers=[],caps=[],reflect=[],dash=[];
 for(let d=-30;d<ROAD_END+20;d+=4){const p=roadPoint(d,5.30),px=roadPoint(d+4,5.30),center=p.clone().lerp(px,.5);let a=Math.atan2(px.x-p.x,px.z-p.z);if(d<380||d>700&&d<1030||d>1430){posts.push({x:p.x,y:p.y+.45,z:p.z,sx:.13,sy:.96,sz:.13});rails.push({x:center.x,y:center.y+.69,z:center.z,ry:a,sx:.22,sy:.27,sz:p.distanceTo(px)+.04});}
 if(Math.floor((d+30)/4)%4===0){for(const side of [-1,1]){const m=roadPoint(d,side*5.05);markers.push({x:m.x,y:m.y+.35,z:m.z,sx:.12,sy:.7,sz:.16});caps.push({x:m.x,y:m.y+.63,z:m.z,sx:.13,sy:.15,sz:.17});reflect.push({x:m.x,y:m.y+.64,z:m.z+.10,sx:.065,sy:.09,sz:.022})}}}
 instanced(new THREE.BoxGeometry(1,1,1),gray,posts);const wbeam=new THREE.Shape();for(const [i,[x,y]] of [[-.28,-.5],[.34,-.30],[-.21,0],[.34,.30],[-.28,.5],[-.45,.5],[.17,.30],[-.38,0],[.17,-.30],[-.45,-.5]].entries()){i?wbeam.lineTo(x,y):wbeam.moveTo(x,y)}wbeam.closePath();const beamGeo=new THREE.ExtrudeGeometry(wbeam,{depth:1,bevelEnabled:false});beamGeo.translate(0,0,-.5);instanced(beamGeo,metal,rails);instanced(new THREE.BoxGeometry(1,1,1),paints,markers);instanced(new THREE.BoxGeometry(1,1,1),black,caps);instanced(new THREE.BoxGeometry(1,1,1),orange,reflect);
 const line=new THREE.MeshStandardMaterial({color:0xe9ead8,roughness:.78,polygonOffset:true,polygonOffsetFactor:-2});
 ribbon(-80,ROAD_END+80,-3.66,-3.55,line,1.2,.077,1);ribbon(-80,ROAD_END+80,3.55,3.66,line,1.2,.077,1);
 for(let d=-75;d<ROAD_END+75;d+=8){const p=roadPoint(d+1.7),p2=roadPoint(d+3.4);dash.push({x:p.x,y:p.y+.076,z:p.z,ry:Math.atan2(p2.x-p.x,p2.z-p.z),rx:0,sx:.13,sy:.012,sz:3.4})}instanced(new THREE.BoxGeometry(1,1,1),line,dash,false);
 // Distance and warning signs, an original local road identity.
 const signCanvas=document.createElement('canvas');signCanvas.width=768;signCanvas.height=384;const ctx=signCanvas.getContext('2d');ctx.fillStyle='#14583a';ctx.fillRect(0,0,768,384);ctx.strokeStyle='#dcedd8';ctx.lineWidth=15;ctx.strokeRect(14,14,740,356);ctx.fillStyle='#fff';ctx.font='bold 60px sans-serif';ctx.fillText('CIREMAI',50,100);ctx.font='34px sans-serif';ctx.fillText('Jalur praktikum',50,160);ctx.fillText('JALUR  /  1,9 km',50,222);ctx.font='bold 65px sans-serif';ctx.fillText('↑',630,300);ctx.fillStyle='#d6e6d7';ctx.font='26px sans-serif';ctx.fillText('PILAR  •  KUNINGAN',50,320);
 const signtex=new THREE.CanvasTexture(signCanvas);signtex.colorSpace=THREE.SRGBColorSpace;const signmat=new THREE.MeshStandardMaterial({map:signtex,roughness:.65,side:THREE.DoubleSide});const p=roadPoint(57,-7.8);add(new THREE.BoxGeometry(.12,2.5,.12),metal,V(p.x-.85,p.y+1.25,p.z));add(new THREE.BoxGeometry(.12,2.5,.12),metal,V(p.x+.85,p.y+1.25,p.z));add(new THREE.PlaneGeometry(2.4,1.2),signmat,V(p.x,p.y+2.05,p.z),0);
 // Utility poles with a sagging cable at the edge of the fields.
 const poles=[];const cableMat=new THREE.LineBasicMaterial({color:0x383c32});for(let d=12;d<1200;d+=58){let p=roadPoint(d,-16);p.y=terrain(p.x,p.z);poles.push({x:p.x,y:p.y+4.25,z:p.z,sx:.15,sy:8.5,sz:.15});let next=roadPoint(d+58,-16);next.y=terrain(next.x,next.z);const points=[];for(let u=0;u<=1.001;u+=.1)points.push(V(lerp(p.x,next.x,u),lerp(p.y,next.y,u)+8.3-1.2*4*u*(1-u),lerp(p.z,next.z,u)));scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),cableMat));}instanced(new THREE.CylinderGeometry(.9,1,1,7),gray,poles);
}
// Original roadside saung: timber joinery, woven panel, individual clay tiles.
function teaRows(){
 // Ground-hugging mid-level plantation geometry. Close-up individual leaf
 // specimens add silhouette details; the continuous contour rows are cheap.
 const cn=document.createElement('canvas');cn.width=cn.height=256;const ctx=cn.getContext('2d');ctx.fillStyle='#354c21';ctx.fillRect(0,0,256,256);
 for(let n=0;n<1850;n++){let x=rnd()*256,y=rnd()*256,a=rnd()*6.283,len=4+rnd()*12;
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=['#2f491d','#4c6927','#66823c','#304b22','#435e28','#243c1c'][Math.floor(rnd()*6)];ctx.beginPath();ctx.moveTo(-len,0);ctx.quadraticCurveTo(0,-len*.48,len,0);ctx.quadraticCurveTo(0,len*.63,-len,0);ctx.fill();
  ctx.strokeStyle='#88995345';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(-len*.7,0);ctx.lineTo(len*.8,0);ctx.stroke();ctx.restore()
 }
 const t=new THREE.CanvasTexture(cn);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;
 const m=new THREE.MeshStandardMaterial({map:t,roughness:.98,vertexColors:true});
 for(let side of [-1,1]){
 const p=[],u=[],c=[],ix=[];for(let j=0;j<13;j++){
  let last=-1;
  for(let d=-52;d<ROAD_END;d+=2.8){
   const l=side*(12+j*3.65+1.25*Math.sin(d/46+j*.11));
   if((side===1&&d<95&&j<3)||(d>230&&noise(d/100,side+6)<.40)||(d>200&&noise(d/36,j+8)<.26)){last=-1;continue}
   const q=p.length/3;for(let k=0;k<5;k++){
    const v=(k-2)/2,pt=roadPoint(d,l+v*1.13),ground=terrain(pt.x,pt.z);
    let y=ground+.045+.56*Math.pow(Math.max(0,1-v*v),.66)+.045*Math.sin(d*2.7+j);
    p.push(pt.x,y,pt.z);u.push(pt.x*1.25,pt.z*1.25);let co=.62+.37*(1-Math.abs(v))+.08*noise(d*2,j);c.push(co,co,co*.86)
   }
   if(last>=0)for(let k=0;k<4;k++)ix.push(last+k,last+k+1,q+k,last+k+1,q+k+1,q+k);last=q;
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;m.side=THREE.DoubleSide;scene.add(mesh)
 }
}
function farmShelters(){
 const woodC=document.createElement('canvas');woodC.width=128;woodC.height=256;const w=woodC.getContext('2d');w.fillStyle='#5f432c';w.fillRect(0,0,128,256);
 for(let i=0;i<180;i++){w.strokeStyle=i%3?'#b79b7350':'#211c1880';w.lineWidth=.3+rnd()*1.8;let x=rnd()*128;w.beginPath();w.moveTo(x,0);w.bezierCurveTo(x+4,80,x-3,155,x+2,256);w.stroke()}
 const woodT=new THREE.CanvasTexture(woodC);woodT.colorSpace=THREE.SRGBColorSpace;
 const timber=new THREE.MeshStandardMaterial({map:woodT,color:0xbb9b76,roughness:.94});
 const tile=new THREE.MeshStandardMaterial({color:0x8b4936,roughness:.92});
 const tile2=new THREE.MeshStandardMaterial({color:0xa36747,roughness:.92});
 const cement=new THREE.MeshStandardMaterial({color:0x9a9484,roughness:1});
 const roofDark=new THREE.MeshStandardMaterial({color:0x51382c,roughness:1});
 const box=new THREE.BoxGeometry(1,1,1);
 const roofs=[[],[]],beams=[],base=[];
 for(const [d,l,scale] of [[67,13,1],[182,-15,1.05],[460,16,.9],[870,-14,.9],[1230,16,1]]){
  const pt=roadPoint(d,l),yaw=Math.atan2(roadDx(d),-1)+.22,y=terrain(pt.x,pt.z);
  const put=(list,x,z,yy,sx,sy,sz,rx=0,rz=0)=>{let q=V(x,0,z).applyAxisAngle(V(0,1,0),yaw);list.push({x:pt.x+q.x*scale,y:y+yy*scale,z:pt.z+q.z*scale,ry:yaw,rx,rz,sx:sx*scale,sy:sy*scale,sz:sz*scale})};
  put(base,0,0,.12,3.8,.25,3.15);put(beams,0,0,.31,3.5,.14,2.85);
  for(let x of [-1.43,1.43])for(let z of [-1.13,1.13]){put(beams,x,z,1.40,.14,2.2,.14);put(beams,x,z,.57,.19,.44,.19)}
  for(let x of [-1.43,1.43]){put(beams,x,0,2.42,.16,.19,2.65);put(beams,x,0,.97,.11,.13,2.35)}
  for(let z of [-1.13,1.13]){put(beams,0,z,2.42,3.15,.14,.16);put(beams,0,z,.98,3.15,.12,.12)}
  // Open-sided veranda and simple timber slats on back wall.
  for(let i=0;i<19;i++)put(beams,-1.38+i*.15,-1.13,1.52,.086,1.11,.065);
  for(let side of [-1,1]){const angle=-side*.48;for(let j=0;j<7;j++)for(let i=0;i<16;i++){
   const z=side*(j+.5)*.245, yy=3.19-Math.abs(z)*.52;put(roofs[Math.floor(rnd()*2)],-1.95+i*.25,z,yy,.258,.063,.34,angle);
  }}
  put(beams,0,0,3.22,4.15,.16,.23);
 }
 instanced(box,timber,beams,true);instanced(box,cement,base,true);
 instanced(box,tile,roofs[0],true);instanced(box,tile2,roofs[1],true);
}
function makeRain(){rainArray=new Float32Array(2400*6);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(rainArray,3));rainPoints=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0xbed3e1,transparent:true,opacity:.26,depthWrite:false}));rainPoints.frustumCulled=false;rainPoints.visible=false;scene.add(rainPoints)}
function updateRain(dt){if(!rainPoints?.visible)return;const p=root.position;for(let i=0;i<rainArray.length;i+=6){if(!rainArray[i+1]||rainArray[i+1]<p.y-2||Math.abs(rainArray[i+2]-p.z)>19){rainArray[i]=p.x+(rnd()-.5)*36;rainArray[i+1]=p.y+rnd()*18+4;rainArray[i+2]=p.z+(rnd()-.5)*36;}rainArray[i+1]-=dt*20;rainArray[i+2]+=dt*1.8;rainArray[i+3]=rainArray[i]-.08;rainArray[i+4]=rainArray[i+1]+.52;rainArray[i+5]=rainArray[i+2]-.045;}rainPoints.geometry.attributes.position.needsUpdate=true}
async function buildWorld(){
 if(!document.createElement('canvas').getContext('webgl2'))throw Error('WebGL 2 tidak tersedia. Aktifkan hardware acceleration di Chrome/Edge.');
 renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,alpha:false,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.00;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xa6bbc1,.00032);camera=new THREE.PerspectiveCamera(56,1,.13,7600);
 sun=new THREE.DirectionalLight(0xffe4be,2.55);sun.position.set(-67,45,-38);sun.castShadow=true;sun.shadow.camera.left=-43;sun.shadow.camera.right=43;sun.shadow.camera.top=43;sun.shadow.camera.bottom=-43;sun.shadow.camera.near=.5;sun.shadow.camera.far=200;sun.shadow.bias=-.0005;sun.shadow.normalBias=.025;scene.add(sun,sun.target);const hemi=new THREE.HemisphereLight(0xbcd7ed,0x68714a,.66);scene.add(hemi);
 sky=new Sky();sky.scale.setScalar(6500);const su=sky.material.uniforms;su.turbidity.value=3.35;su.rayleigh.value=2.2;su.mieCoefficient.value=.0045;su.mieDirectionalG.value=.83;su.sunPosition.value.copy(V(-.65,.34,.48));scene.add(sky);
 const cloudMat=new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,depthTest:true,uniforms:{cover:{value:.47},tint:{value:new THREE.Color(0xeef4f1)}},vertexShader:`varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`varying vec3 vWorld;uniform float cover;uniform vec3 tint;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}float fb(vec2 p){float f=0.,a=.56;for(int i=0;i<5;i++){f+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.9;a*=.49;}return f;}void main(){vec3 d=normalize(vWorld-cameraPosition);if(d.y<.025)discard;vec2 p=d.xz/(d.y+.18)*2.4+vec2(4.9,2.);float q=fb(p);float alpha=smoothstep(cover,cover+.20,q)*smoothstep(.035,.15,d.y)*.91;vec3 c=mix(vec3(.56,.66,.70),tint,smoothstep(cover+.03,cover+.31,q));gl_FragColor=vec4(c,alpha);}`});clouds=new THREE.Mesh(new THREE.SphereGeometry(5700,40,24),cloudMat);clouds.frustumCulled=false;clouds.renderOrder=1;scene.add(clouds);
 resize();loadProgress(20,'Membaca peta tekstur PBR dan HDRI');skyHDR=await new RGBELoader().loadAsync(asset('sky.hdr'));skyHDR.mapping=THREE.EquirectangularReflectionMapping;const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(skyHDR).texture;scene.environmentIntensity=.70;scene.background=skyHDR;scene.backgroundIntensity=.83;scene.backgroundRotation.y=.6;scene.environmentRotation.y=.6;pmrem.dispose();
 const [roadTex,roadN,roadR,groundTex,groundN,grassTex,shoulderN]=await Promise.all([tex('asphalt_02-color.jpg',true),tex('asphalt_02-normal.jpg'),tex('asphalt_02-rough.jpg'),tex('leafy_grass-color.jpg',true),tex('leafy_grass-normal.jpg'),tex('forest_ground_04-color.jpg',true),tex('forest_ground_04-normal.jpg')]);
 roadNormal=roadN;roadMat=new THREE.MeshStandardMaterial({map:roadTex,normalMap:roadN,roughnessMap:roadR,roughness:.94,metalness:.01,normalScale:new THREE.Vector2(.8,.8),vertexColors:true,color:0xd0d0c8});
 const ground=new THREE.MeshStandardMaterial({map:groundTex,normalMap:groundN,normalScale:new THREE.Vector2(.65,.65),roughness:.99,vertexColors:true,color:0xffffff});
 // Distance-aware material: local photographic detail, landscape-scale pigment,
 // and restrained mottling of the far hillside. Normal texture remains PBR.
 ground.onBeforeCompile=sh=>{
 sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
 float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1.,0.)),f.x),mix(gh(i+vec2(0.,1.)),gh(i+1.),f.x),f.y);}
 `).replace('#include <map_fragment>',`#ifdef USE_MAP
 vec4 texel=texture2D(map,vMapUv);
 float grain=gn(vMapUv*.17)*.6+gn(vMapUv*.025)*.4;
 float distanceMix=smoothstep(75.,450.,length(vViewPosition));
 vec3 local=texel.rgb*vec3(.62,.91,.48)+vec3(.008,.020,.005);
 local*=.70+grain*.53;
 float patchNoise=gn(vMapUv*.045);
 // Canopy at landscape scale, including small crowns rather than bald hills.
 float crownNoise=gn(vMapUv*.61)*.42+gn(vMapUv*.22)*.36+gn(vMapUv*.075)*.22;
 vec3 distant=mix(vec3(.028,.073,.034),vec3(.104,.190,.081),crownNoise)*(0.65+patchNoise*.60);
 distant*=.85+.25*gn(vMapUv*.92);
 diffuseColor.rgb*=mix(local,distant,distanceMix);
 #endif`);
 };
 loadProgress(39,'Membentuk pegunungan, lembah dan jalur');await new Promise(r=>setTimeout(r,25));makeTerrainV2(ground);
 const shoulder=new THREE.MeshStandardMaterial({map:grassTex,normalMap:shoulderN,normalScale:new THREE.Vector2(.75,.75),color:0xa7a187,roughness:.98});ribbon(-95,ROAD_END+95,-5.52,-3.82,shoulder,1.2,.016,2.2);ribbon(-95,ROAD_END+95,3.82,5.52,shoulder,1.2,.016,2.2);roadMesh=makeRoadSurface(roadMat);wetFX=wetRoad(renderer,scene,roadMat);roadside();teaRows();farmShelters();
 loadProgress(55,'Memuat model pohon, perdu, pakis, rumput dan batu');await new Promise(r=>setTimeout(r,25));await vegetationV2();await rijalLandmarks();
 // Road obstacle is a traffic barricade with reflective bands, not a crash target.
 const obs=new THREE.Group();const base=new THREE.Mesh(new THREE.BoxGeometry(1.75,.85,.30),new THREE.MeshStandardMaterial({color:0xc2bfb0,roughness:.82}));base.position.y=.55;base.castShadow=true;obs.add(base);
 for(let j=0;j<5;j++){let band=new THREE.Mesh(new THREE.BoxGeometry(.19,.15,.037),new THREE.MeshStandardMaterial({color:0xc74b24,emissive:0x381204,roughness:.62}));band.position.set(-.7+j*.35,.78,.17);band.rotation.z=.30;obs.add(band)}let footM=new THREE.MeshStandardMaterial({color:0x5b6259,roughness:.92});for(let j of [-.65,.65]){let f=new THREE.Mesh(new THREE.BoxGeometry(.36,.12,.8),footM);f.position.set(j,.06,0);obs.add(f)}obstacle=obs;obstacle.position.copy(roadPoint(routeD(obstacleS),obstacleL));obstacle.rotation.y=Math.atan2(roadDx(routeD(obstacleS)),-1);scene.add(obstacle);makeRain();
 loadProgress(76,'Memuat mobil Teslaroy · permukaan CAD diperbaiki');const car=await new GLTFLoader().loadAsync(asset('teslaroy-roadworthy.glb'));model=car.scene;model.updateMatrixWorld(true);let box=new THREE.Box3().setFromObject(model);let size=box.getSize(V()),center=box.getCenter(V());const f=4.55/size.z;model.scale.setScalar(f);model.position.set(-center.x*f,-box.min.y*f,-center.z*f); // local front is +Z
 // Source: user's teslaroy.glb. Original CAD model material areas were
 // assigned and wheel pivots aligned in the offline GLB preparation step.
 model.traverse(o=>{
  if(o.isMesh){
   o.castShadow=true;o.receiveShadow=true;
   const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m.name==='PILAR deep metallic teal'){m.color.set(0x1d5964);m.metalness=.68;m.roughness=.25;if(m.isMeshPhysicalMaterial){m.clearcoat=.75;m.clearcoatRoughness=.23}}
   for(const mat of mats){if(mat.name==='Rear running lights'&&!brakeLampMaterials.includes(mat))brakeLampMaterials.push(mat)}
  }
  if(/^Wheel(Front|Rear)[LR]$/.test(o.name))wheels.push({o,q:o.quaternion.clone(),front:o.name.includes('Front')});
 });
 root=new THREE.Group();root.add(model);scene.add(root);root.updateMatrixWorld(true);
 // Preserve original body and wheel geometry. A dedicated sprung body group
 // rotates around the center of the chassis, independently of the tires.
 bodyVisual=new THREE.Group();bodyVisual.name='Sprung body';bodyVisual.position.y=.55;root.add(bodyVisual);root.updateMatrixWorld(true);
 const shell=model.getObjectByName('teslaroadsterfix-1@teslaroy');if(shell)bodyVisual.attach(shell);
 // Move only the front steering pivot from the outer rim to the tire center.
 // Move children by the inverse shift, so stationary geometry is unchanged.
 for(const w of wheels){const world=w.o.getWorldPosition(V());w.side=Math.sign(world.x);
  if(w.front){const shift=-w.side*.145/f;w.o.position.x+=shift;for(const c of w.o.children)c.position.x-=shift;}
 }
 root.updateMatrixWorld(true);
 licensePlate(bodyVisual,-2.29,-.02);vega=await make125ZR(asset("125zr-pilar.glb"));if(vega.root.userData.fallback)$('vehicleSelect').querySelector('option[value="vega"]').textContent='125ZR · model cadangan';root.add(vega.root);vega.root.visible=false;
 animals=SPECIES.map(a=>{const m=createAnimal(a.kind);scene.add(m.root);return {...a,...m}});
 aiRoute=makeGuide();scene.add(aiRoute);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;let sc=shadowCanvas.getContext('2d'),grad=sc.createRadialGradient(64,64,2,64,64,62);grad.addColorStop(0,'rgba(0,0,0,.65)');grad.addColorStop(.5,'rgba(0,0,0,.38)');grad.addColorStop(1,'rgba(0,0,0,0)');sc.fillStyle=grad;sc.fillRect(0,0,128,128);let shadow=new THREE.Mesh(new THREE.PlaneGeometry(3.3,6.2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.028;root.add(shadow);carShadow=shadow;
 setQuality($('quality').value);setWeather('dry');placeCar(0,true);updateVegetation();loadProgress(97,'Menyiapkan instrumen dan Blockly');renderer.render(scene,camera);drawGraph();worldReady=true;last=lastFPS=performance.now();frames=0;$('load').style.display='none';$('renderStatus').textContent='WebGL 2 · '+({high:'Detail',balanced:'Seimbang',low:'Ringan'}[quality]);requestAnimationFrame(loop);
}
function setWeather(w,keepAtmosphere=false){surface=w;$('weather').value=w;$('mu').textContent=MU[w].toFixed(2);if(!keepAtmosphere)atmosphere=w==='dry'?'clear':w==='wet'?'rain':'fog';$('atmosphere').value=atmosphere;const rainy=atmosphere==='rain',foggy=atmosphere==='fog',cloudy=atmosphere==='cloud';$('weatherLabel').textContent=({clear:'Pagi cerah',cloud:'Mendung',rain:'Hujan',fog:'Kabut'}[atmosphere])+' · Jalan '+WNAME[w].toLowerCase();if(!roadMat)return;renderDirty=true;wetFX?.set(w==='dry'?0:1);roadMat.roughness=w==='dry'?.94:.35;roadMat.metalness=w==='dry'?.03:.08;roadMat.color.set(w==='dry'?0xd0d0c8:0x8a9092);roadMat.normalScale.setScalar(w==='dry'?.8:.36);sun.intensity=atmosphere==='clear'?2.55:cloudy?1.4:1.0;scene.environmentIntensity=atmosphere==='clear'?.70:.5;scene.fog.color.set(atmosphere==='clear'?0xa6bbc1:0xa9b9b8);scene.fog.density=foggy?.004:rainy?.0016:.00042;scene.background=atmosphere==='clear'?skyHDR:new THREE.Color(0xabbcc2);sky.visible=atmosphere!=='clear';clouds.visible=atmosphere!=='clear';sky.material.uniforms.turbidity.value=atmosphere==='clear'?3.35:9;sky.material.uniforms.rayleigh.value=atmosphere==='clear'?2.2:.8;rainPoints.visible=rainy;clouds.material.uniforms.cover.value=cloudy?.76:.6;renderer.shadowMap.needsUpdate=true}
function selectVehicle(type){if(!vega||!VEHICLE_PROFILES[type])return;vehicleType=type;const profile=VEHICLE_PROFILES[type];model.visible=bodyVisual.visible=type==='car';vega.root.visible=type==='vega';carShadow.scale.set(type==='vega'?.34:1,type==='vega'?.45:1,1);const mass=$('mass');mass.min=type==='vega'?100:900;mass.max=type==='vega'?300:2300;mass.step=type==='vega'?5:10;mass.value=profile.mass;$('massVal').textContent=profile.mass+' kg';state.m=profile.mass;resetState(false);$('vehicleSelect').value=type;toast(type==='car'?'Teslaroy · R 12 AL':(vega.root.userData.fallback?'125ZR · model cadangan':'Yamaha 125ZR'));}
function clearHazard(){if(hazard)hazard.animal.root.visible=false;hazard=null;}
function spawnWildlife(force=false){if(trial||!animals.length||hazard||!$('wildlife').checked)return;const d=Math.max(27,state.stopDistance+state.v*1.25+12);let s=state.s+d+Math.random()*12;if(s>TOTAL-22)return;if($('obstacle').checked&&s>obstacleS-15&&state.s<obstacleS-15)s=Math.min(s,obstacleS-22);if(s-state.s<d*.65)return;const animal=animals[Math.floor(Math.random()*animals.length)],side=Math.random()<.5?-1:1;hazard={animal,s,l:side*4.8,side,age:0,phase:'approach'};animal.root.visible=true;toast(animal.name+' terlihat di tepi jalan — beri jalan.');renderDirty=true;}
function advanceWildlife(dt){if(trial||!$('wildlife').checked){clearHazard();return}if(!hazard){if(state.v>2&&state.s>=nextHazard)spawnWildlife();return}hazard.age+=dt;const d=hazard.s-state.s;let moving=hazard.phase!=='wait';if(hazard.phase==='approach'){hazard.l-=hazard.side*2.2*dt;if(Math.abs(hazard.l)<.9){hazard.phase='wait';hazard.l=hazard.side*.9;hazard.wait=0;}}else if(hazard.phase==='wait'){hazard.wait+=dt;if((d<14&&state.v<.8)||hazard.wait>12||d<5){hazard.phase='cross';moving=true;}}else hazard.l-=hazard.side*2.6*dt;const dRoad=routeD(hazard.s),p=roadPoint(dRoad,hazard.l);hazard.animal.root.position.copy(p);hazard.animal.root.rotation.y=Math.atan2(roadDx(dRoad),-1)+hazard.side*Math.PI/2;hazard.animal.animate(hazard.age,moving);if(hazard.l*hazard.side < -5||d< -5){clearHazard();nextHazard=state.s+110+Math.random()*170;}}
function wildlifeNear(){return !!hazard&&hazard.s>=state.s-1&&hazard.s-state.s<120;}
function distanceAt(s,l,heading=0){
 if(trial)return Infinity;
 const moto=vehicleType==='vega',w=moto?.50:1.12,a=moto?1.05:2.28;
 const fixed=$('obstacle').checked?obstacleDistance(s,l,heading,obstacleS,obstacleL,w,a):Infinity;
 // A crossing reserves both lanes until the animal has actually left the road.
 const wild=hazard&&hazard.s>=s-1?Math.max(0,hazard.s-s-a-.7):Infinity;
 return Math.min(fixed,wild)
}
function distanceSensor(){return distanceAt(state.s,state.l,state.heading)}
function roadCurvature(d){const dx=roadDx(d),dd=(roadDx(d+.6)-roadDx(d-.6))/1.2;return dd/Math.pow(1+dx*dx,1.5)}
function upcomingCurvature(s=state.s){let peak=0;for(let m=0;m<=42;m+=7)peak=Math.max(peak,Math.abs(roadCurvature(routeD(s+m))));return peak}
function resetState(notice=true){
 if(runner)endProgram('Program dihentikan');
 if(trial){trial=null;$('trialState').textContent='Percobaan dibatalkan';$('trialRun').disabled=false;lockTrialControls(false)}
 Object.assign(state,createVehicle(state.m));state.profile=VEHICLE_PROFILES[vehicleType];clearHazard();nextHazard=65+Math.random()*70;keys.clear();telemetry=[];telAt=0;
 if(obstacle)obstacle.visible=$('obstacle').checked;
 if(worldReady){placeCar(0,true);updateVegetation();renderDirty=true;renderer.shadowMap.needsUpdate=true;hud(performance.now())}
 if(notice)toast('Kendaraan dikembalikan ke titik awal');
}
function endProgram(msg='Program selesai'){
 runner=null;$('runState').textContent=msg;$('run').disabled=false;$('stopProg').disabled=true;
 try{workspace.highlightBlock(null)}catch{}if(state.mode==='program'){state.mode='cruise';state.target=0;state.brake=true;clearAssists(state)}
}
function driveContext(v){return {mu:MU[surface],curvature:roadCurvature(routeD(v.s)),lookCurvature:upcomingCurvature(v.s),distanceAt,
 obstacleS,obstacleL,wildlifeActive:!!hazard&&hazard.s>=v.s-1&&hazard.s-v.s<120,roadEnd:TOTAL,
 gas:keys.has('w'),brake:keys.has('s'),hardBrake:keys.has(' '),left:keys.has('a'),right:keys.has('d')}}
function physics(dt){
 advanceWildlife(dt);
 const event=stepVehicle(state,driveContext(state),dt);
 if(event==='collision'){toast(wildlifeNear()?'Simulasi dihentikan sebelum kontak satwa. Uji ulang jarak aman.':'Rintangan tercapai — kendaraan dihentikan. Uji AEB, ACC atau pindah lajur.');if(runner)endProgram('Rintangan tercapai')}
 if(event==='end'){if(runner)endProgram('Akhir lintasan');if(trial)finishTrial(false)}
 if(trial)trialTick();
}
// Original PILAR navigation overlay, projected into world coordinates. Each
// trace is generated by stepping a clone of the actual active controller.
let guideStamp=-Infinity,guideWasAuto=false;
function makeGuide(){
 const group=new THREE.Group();group.name='PILAR · Prediksi jalur';group.visible=false;
 const capacity=90;
 function geometry(n){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));g.setDrawRange(0,0);return g}
 const g=geometry(capacity*2),indices=[];
 for(let i=0;i<capacity-1;i++){let a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2)}
 g.setIndex(indices);
 const ribbon=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x60ddf2,transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1}));ribbon.frustumCulled=false;group.add(ribbon);
 const edgeMat=new THREE.LineBasicMaterial({color:0x8df0ff,transparent:true,opacity:.95,toneMapped:false,depthWrite:false});
 const edges=new THREE.LineSegments(geometry(capacity*4),edgeMat);edges.frustumCulled=false;group.add(edges);
 const arrows=new THREE.LineSegments(geometry(capacity*4),edgeMat);arrows.frustumCulled=false;group.add(arrows);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.73,.9,48),new THREE.MeshBasicMaterial({color:0x8df0ff,transparent:true,opacity:.95,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}));ring.rotation.x=-Math.PI/2;group.add(ring);
 const target=new THREE.Mesh(new THREE.ConeGeometry(.24,.55,4),ring.material);target.rotation.z=Math.PI;group.add(target);
 const box=new THREE.BoxHelper(obstacle,0xffb15a);box.material.toneMapped=false;box.material.depthWrite=false;box.visible=false;group.add(box);
 group.userData={ribbon,edges,arrows,ring,target,box};return group
}
function updateGuide(force=false){
 if(!aiRoute)return;const active=isAutonomous(state),now=performance.now(),was=guideWasAuto;
 aiRoute.visible=active;guideWasAuto=active;if(!active)return;
 if(!force&&was&&now-guideStamp<100)return;guideStamp=now;
 const p=predictTrajectory(state,driveContext),{ribbon,edges,arrows,ring,target,box}=aiRoute.userData;
 const points=p.points.slice(0,89),col=state.safetyHold||state.aebLatched||p.holding?0xffaa61:state.avoidPhase==='passing'||state.avoidPhase==='returning'?0x80f5ac:0x72e5ff;
 ribbon.material.color.setHex(col);edges.material.color.setHex(col);ring.material.color.setHex(col);
 const rw=ribbon.geometry.attributes.position,ed=edges.geometry.attributes.position,ar=arrows.geometry.attributes.position;
 const half=vehicleType==='vega'?.46:1.00,pt=(d,l,h=.115)=>{const q=roadPoint(routeD(d),l);q.y+=h;return q};
 const write=(a,i,v)=>a.setXYZ(i,v.x,v.y,v.z);
 let ei=0,ai=0,prev=null,lastArrow=state.s-4;
 for(let i=0;i<points.length;i++){
  const q=points[i],a=pt(q.s,q.l-half),b=pt(q.s,q.l+half);write(rw,i*2,a);write(rw,i*2+1,b);
  if(prev){write(ed,ei++,prev.a);write(ed,ei++,a);write(ed,ei++,prev.b);write(ed,ei++,b);}
  if(q.s>lastArrow+4.6&&i>0){const tip=pt(q.s+.35,q.l,.15);write(ar,ai++,pt(q.s-.6,q.l-.48,.15));write(ar,ai++,tip);write(ar,ai++,pt(q.s-.6,q.l+.48,.15));write(ar,ai++,tip);lastArrow=q.s;}
  prev={a,b};
 }
 ribbon.geometry.setDrawRange(0,Math.max(0,points.length-1)*6);edges.geometry.setDrawRange(0,ei);arrows.geometry.setDrawRange(0,ai);rw.needsUpdate=ed.needsUpdate=ar.needsUpdate=true;
 // Marker shows predicted front bumper stopping/preview endpoint, not an arbitrary waypoint.
 const end=pt(Math.min(TOTAL,p.end.s+(vehicleType==='vega'?1.14:2.35)),p.end.l,.14);
 ring.position.copy(end);target.position.copy(end);target.position.y+=.58;
 const obj=wildlifeNear()?hazard.animal.root:$('obstacle').checked&&obstacleS>=state.s-3&&obstacleS-state.s<120?obstacle:null;
 box.visible=!!obj;if(obj)box.setFromObject(obj);
 aiRoute.userData.preview=p;
}
function placeCar(dt,snap=false){
 const d=routeD(state.s),p=roadPoint(d,state.l),roadYaw=Math.atan2(roadDx(d),-1),yaw=roadYaw-state.heading;
 const grade=(roadY(d+.5)-roadY(d-.5))/Math.sqrt(1+roadDx(d)**2);
 root.position.set(p.x,p.y+.055,p.z);root.rotation.set(-Math.atan(grade),yaw,0,'YXZ');
 dir.set(Math.sin(yaw),0,Math.cos(yaw));const roadDir=V(Math.sin(roadYaw),0,Math.cos(roadYaw));
 wheelQ.setFromAxisAngle(wheelAxis,state.traveled/.35);
 const [anglePlus,angleMinus]=wheelAngles(state.steer);
 for(const w of wheels){const angle=w.front?(w.side>0?anglePlus:angleMinus):0;
  steerQ.setFromAxisAngle(upAxis,-angle);w.o.quaternion.copy(steerQ).multiply(w.q).multiply(wheelQ);
  w.o.userData.steeringAngle=angle;
 }
 if(bodyVisual){bodyVisual.rotation.x=-state.pitch;bodyVisual.rotation.z=-state.roll;}if(vehicleType==="vega")vega.animate(state);
 updateGuide(snap);
 for(const mat of brakeLampMaterials)mat.emissiveIntensity=state.brake||state.brakePedal>.15||state.a<-.42?2.55:1;
 // Chase camera follows the vehicle's actual yaw, with a horizon-stable blend
 // toward the road's forward direction so fast steering does not whip the camera.
 const cameraDir=dir.clone().lerp(roadDir,.33).normalize();normal.set(Math.cos(yaw),0,-Math.sin(yaw));
 let cp,lp;const back=V(-cameraDir.x,0,-cameraDir.z);
 if(cameraMode===0){cp=p.clone().addScaledVector(back,vehicleType==='vega'?5.6:8.8).addScaledVector(normal,.25).add(V(0,3.5,0));lp=p.clone().addScaledVector(cameraDir,19).add(V(0,1.13,0))}
 else if(cameraMode===1){cp=p.clone().addScaledVector(dir,1.77).add(V(0,1.13,0));lp=p.clone().addScaledVector(dir,38).add(V(0,1.10,0))}
 else if(cameraMode===2){cp=p.clone().addScaledVector(dir,.48).addScaledVector(normal,-.30).add(V(0,1.42,0));lp=p.clone().addScaledVector(dir,35).add(V(0,1.42,0))}
 else {cp=p.clone().addScaledVector(back,vehicleType==='vega'?4.7:7.0).addScaledVector(normal,vehicleType==='vega'?-3.65:-4.9).add(V(0,vehicleType==='vega'?2.65:3.25,0));lp=p.clone().addScaledVector(cameraDir,camera.aspect<.9?1.9:3.4).add(V(0,1.0,0))}
 const k=snap?1:1-Math.exp(-dt*5.7);camera.position.lerp(cp,k);look.lerp(lp,k);camera.lookAt(look);
 const fov=cameraMode===0?(camera.aspect<.9?71:54):cameraMode===3?(camera.aspect<.9?70:55):64;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
 sky.position.copy(camera.position);clouds?.position.copy(camera.position);sun.position.copy(p).add(V(-67,45,-38));sun.target.position.copy(p);
}
let ac,osc,gain,filter;function toggleSound(){soundOn=!soundOn;if(soundOn){try{if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();osc=ac.createOscillator();osc.type='sawtooth';filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=185;gain=ac.createGain();gain.gain.value=0;osc.connect(filter).connect(gain).connect(ac.destination);osc.start()}ac.resume();}catch{soundOn=false;toast('Audio tidak tersedia')}}$('sound').textContent='Suara: '+(soundOn?'ON':'OFF');if(gain&&!soundOn)gain.gain.setTargetAtTime(0,ac.currentTime,.05)}
function updateSound(){if(!ac||!gain||!soundOn)return;const f=32+state.v*3.7+Math.max(0,state.a)*3;osc.frequency.setTargetAtTime(f,ac.currentTime,.08);filter.frequency.setTargetAtTime(110+state.v*12,ac.currentTime,.08);gain.gain.setTargetAtTime(document.hidden?0:.055+Math.min(.055,state.v*.002),ac.currentTime,.08)}
function drawMap(){const cv=$('map'),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;cv.width=w*devicePixelRatio;cv.height=h*devicePixelRatio;let c=cv.getContext('2d');c.scale(devicePixelRatio,devicePixelRatio);c.clearRect(0,0,w,h);const X=d=>15+(d/ROAD_END)*(w-30),Y=d=>h/2+roadX(d)*.24;c.beginPath();for(let d=0;d<=ROAD_END;d+=15)d===0?c.moveTo(X(d),Y(d)):c.lineTo(X(d),Y(d));c.strokeStyle='#4b6d5e';c.lineWidth=7;c.stroke();c.strokeStyle='#a6ccb1';c.lineWidth=2;c.stroke();let d=routeD(state.s);c.beginPath();c.arc(X(d),Y(d),5,0,Math.PI*2);c.fillStyle='#b9ffcb';c.fill();$('mapLabel').textContent='POSISI '+Math.round(state.s)+' / '+(TOTAL/1000).toFixed(1)+' km'}
function drawGraph(){const cv=$('graph'),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;cv.width=w*devicePixelRatio;cv.height=h*devicePixelRatio;const c=cv.getContext('2d');c.scale(devicePixelRatio,devicePixelRatio);const left=30,bottom=h-22,top=10;let max= Math.max(40,...telemetry.map(p=>p.v))*1.08;for(let k=0;k<=4;k++){let y=bottom-k*(bottom-top)/4;c.strokeStyle='#294141';c.beginPath();c.moveTo(left,y);c.lineTo(w-7,y);c.stroke();c.fillStyle='#a9beba';c.font='10px sans-serif';c.fillText(Math.round(max*k/4),2,y+4)}c.fillText('km/j',2,10);c.fillText('waktu (s)',w-55,h-5);if(telemetry.length<2)return;const t0=telemetry[0].t,t1=Math.max(t0+1,telemetry.at(-1).t);c.beginPath();telemetry.forEach((p,i)=>{let x=left+(p.t-t0)/(t1-t0)*(w-left-7),y=bottom-(p.v/max)*(bottom-top);i?c.lineTo(x,y):c.moveTo(x,y)});c.strokeStyle='#a1f0b5';c.lineWidth=2;c.stroke()}
function hud(now){$('speed').textContent=Math.round(state.v*3.6);$('speedbar').style.width=clamp(state.v*3.6/120*100,0,100)+'%';$('acc').textContent=state.a.toFixed(2)+' m/s²';$('dist').textContent=state.traveled.toFixed(1)+' m';$('energy').textContent=(.5*state.m*state.v*state.v/1000).toFixed(1)+' kJ';const dist=distanceSensor();const auto=isAutonomous(state);const plan=state.planDistance;for(const [id,active] of [['manual',state.mode==='manual'],['cruise',state.mode==='cruise'&&!auto&&!state.brake&&state.target>0],['autopilot',auto]]){$(id).classList.toggle('mode-active',active);$(id).classList.toggle('primary',id==='manual'&&active);$(id).setAttribute('aria-pressed',String(active))}$('aiPlan').textContent=state.avoidPhase==='passing'?'Lintasan menghindar':state.avoidPhase==='returning'?'Kembali ke lajur':state.safetyHold||state.aebLatched?'Berhenti aman':state.lane<0?'Lajur kiri':'Lajur kanan';$('aiGap').textContent=Number.isFinite(plan)?plan.toFixed(1)+' m':'Bebas';$('aiHUD').hidden=!auto;$('aiDecision').textContent=state.controller;$('aiObject').textContent=wildlifeNear()?hazard.animal.name:Number.isFinite(dist)?'Penghalang statis':'Jalur bebas';$('aiBrake').textContent=Math.round(state.brakePedal*100)+'%';$('aiMargin').textContent=Number.isFinite(plan)?(plan-state.stopDistance).toFixed(1)+' m':'—';$('aiHUD').dataset.risk=state.brakePedal>.2?'brake':wildlifeNear()?'caution':'safe';$('aiExit').hidden=!auto;$('steerValue').textContent=(state.steer*180/Math.PI).toFixed(1)+'°';$('steerWheel').style.transform='rotate('+state.steer*180/Math.PI*3.5+'deg)';$('controlStatus').textContent=state.controller;$('latG').textContent=(state.latAccel/9.81).toFixed(2)+' g';$('targetSpeed').textContent=state.mode==='manual'?'—':Math.round(state.targetEffective)+' km/j';$('stopEstimate').textContent=state.stopDistance.toFixed(1)+' m';$('sensor').textContent=Number.isFinite(dist)?dist.toFixed(1)+' m':'—';$('sensorNote').textContent=dist<15?'Rintangan dekat':Number.isFinite(dist)?'Rintangan terdeteksi':'Jalur aman';if(state.elapsed-telAt>.25){telAt=state.elapsed;telemetry.push({t:state.elapsed,v:state.v*3.6});if(telemetry.length>120)telemetry.shift();drawGraph()}drawMap();if(now-lastFPS>1000){$('fps').textContent=(frames*1000/(now-lastFPS)).toFixed(frames*1000/(now-lastFPS)<10?1:0)+' FPS · Offline';frames=0;lastFPS=now}}
let vegLast=0,vegPosition=null,vegQuality='';
let lastHud=0,lastShadow=0,shadowPos=null,lastRender=0,liveUntil=0,lastIdle=false;
function loop(now){
 requestAnimationFrame(loop);const raw=Math.max(1,now-last);last=now;
 if(document.hidden)return;
 const active=Boolean(runner||trial||keys.size||state.v>.015||(state.mode!=='manual'&&state.target>0)||(state.v<.04&&(Math.abs(state.steer)>.005||Math.abs(state.steerInput)>.005))||atmosphere==='rain'||!!hazard);
 if(active)liveUntil=now+500;
 const animated=active||now<liveUntil;
 if(!animated&&!renderDirty){
   if(!lastIdle){hud(now);$('fps').textContent='Siaga · Offline';lastIdle=true}
   return;
 }
 lastIdle=false;
 // Fit mobile display refresh; cap drawing resolution separately from physics.
 const period=compactDevice()?1000/35:1000/60;
 if(now-lastRender<period&&!renderDirty)return;
 const rawRender=lastRender?Math.min(220,now-lastRender):16;lastRender=now;
 const dt=Math.min(.18,rawRender/1000);
 if(animated){frames++;avgFrame=avgFrame*.95+rawRender*.05;
  if(qualityMode==='auto'&&now-qualitySince>8000&&avgFrame>41&&quality!=='low'){quality=quality==='high'?'balanced':'low';applyQuality();avgFrame=22;}
  if(runner)programTick(dt);const steps=Math.ceil(dt/.012),h=dt/steps;for(let i=0;i<steps;i++)physics(h);
 }
 placeCar(dt);
 const moved=!vegPosition||root.position.distanceToSquared(vegPosition)>25;
 if((now-vegLast>300||renderDirty)&&(moved||vegQuality!==quality)){vegLast=now;vegPosition=root.position.clone();vegQuality=quality;updateVegetation();renderer.shadowMap.needsUpdate=true}
 if(renderer.shadowMap.enabled&&now-lastShadow>(quality==='high'?90:240)&&(!shadowPos||root.position.distanceToSquared(shadowPos)>.5)){
  renderer.shadowMap.needsUpdate=true;lastShadow=now;shadowPos=root.position.clone();
 }
 updateRain(dt);updateSound();wetFX?.update(camera,now,root.position.y-.01,quality==="high",[roadMesh,rainPoints,aiRoute].filter(Boolean));renderer.render(scene,camera);renderDirty=false;
 if(now-lastHud>120){hud(now);lastHud=now}
}
// Inquiry: clamp controlled trials to a straight, obstacle-free test segment.
function lockTrialControls(active){renderDirty=true;for(const id of ['weather','atmosphere','vehicleSelect','wildlife','mass','obstacle','manual','cruise','autopilot','brake','stop','run','trialSpeed','trialWeather'])$(id).disabled=active;}
function startTrial(){if(!worldReady)return;resetState(false);setWeather($('trialWeather').value);const initial=Number($('trialSpeed').value);state.mode='trial';clearAssists(state);if(obstacle)obstacle.visible=false;state.target=initial;state.brake=false;trial={phase:'accelerating',speed:initial,surface,mass:state.m,startS:0,initialV:0,startTime:0};$('trialRun').disabled=true;lockTrialControls(true);$('trialState').textContent='Mempercepat hingga '+initial+' km/jam…';$('trialDistance').textContent='—';$('trialIdeal').textContent='—';}
function trialTick(){if(!trial)return;const v=trial.speed/3.6;if(trial.phase==='accelerating'&&state.v>=v-.15){trial.phase='braking';trial.startS=state.s;trial.startTime=state.elapsed;trial.initialV=state.v;state.target=0;state.brake=true;$('trialState').textContent='Mengerem penuh…';$('trialIdeal').textContent=(trial.initialV**2/(2*MU[trial.surface]*9.81)).toFixed(2)+' m'}else if(trial.phase==='braking'){let d=state.s-trial.startS;$('trialDistance').textContent=d.toFixed(2)+' m';if(state.v<.015)finishTrial(true)}}
function finishTrial(ok){if(!trial)return;let t=trial;trial=null;if(obstacle)obstacle.visible=$('obstacle').checked;state.mode='manual';clearAssists(state);state.target=0;state.brake=false;$('trialRun').disabled=false;lockTrialControls(false);if(!ok){$('trialState').textContent='Percobaan dibatalkan karena lintasan berakhir.';return}const dist=state.s-t.startS,ideal=t.initialV**2/(2*MU[t.surface]*9.81);records.push({surface:WNAME[t.surface],mu:MU[t.surface],mass:t.mass,speed:t.initialV*3.6,distance:dist,ideal,time:state.elapsed-t.startTime});$('trialDistance').textContent=dist.toFixed(2)+' m';$('trialState').textContent='Percobaan selesai · data ditambahkan';renderTrials();toast('Percobaan tercatat: '+dist.toFixed(2)+' m')}
function renderTrials(){const list=$('trialList');list.textContent='';records.forEach((r,i)=>{const li=document.createElement('li');const b=document.createElement('b');b.textContent='Percobaan '+(i+1)+' · '+r.surface;li.append(b,document.createElement('br'),document.createTextNode(r.speed.toFixed(1)+' km/j · '+r.mass+' kg · '+r.distance.toFixed(2)+' m (ideal '+r.ideal.toFixed(2)+' m)'));list.append(li)});$('exportCSV').disabled=!records.length;$('saveReport').disabled=!records.length;try{localStorage.setItem('pilar-ciremai-trials',JSON.stringify(records))}catch{}}
function download(name,content,type){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([content],{type}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
function csv(){return ['Percobaan,Permukaan,Mu,Massa_kg,Kecepatan_km_jam,Jarak_rem_m,Prediksi_ideal_m,Waktu_rem_s',...records.map((r,i)=>[i+1,r.surface,r.mu,r.mass,r.speed.toFixed(2),r.distance.toFixed(3),r.ideal.toFixed(3),r.time.toFixed(3)].join(','))].join('\r\n')}
try{records=JSON.parse(localStorage.getItem('pilar-ciremai-trials')||'[]');if(!Array.isArray(records)||!records.every(r=>Number.isFinite(r.speed)&&Number.isFinite(r.distance)&&Number.isFinite(r.ideal)))records=[]}catch{records=[]}renderTrials();
// Blockly uses its real offline editor; interpret an explicit subset of blocks.
// Never execute arbitrary generated JavaScript.
Blockly.defineBlocksWithJsonArray([
 {type:'pilar_wildlife',message0:'satwa terdeteksi?',output:'Boolean',colour:125,tooltip:'Sensor simulasi mendeteksi penyeberangan satwa di koridor depan'},
 {type:'pilar_wildlife_policy',message0:'proteksi satwa %1',args0:[{type:'field_dropdown',name:'ON',options:[['aktif','ON'],['nonaktif','OFF']]}],previousStatement:null,nextStatement:null,colour:266,tooltip:'Rem adaptif dan tahan lajur; tidak menyalip satwa'},
 {type:'pilar_wildlife_spawn',message0:'uji penyeberangan satwa acak',previousStatement:null,nextStatement:null,colour:266},
 {type:'pilar_start',message0:'ketika program dijalankan',nextStatement:null,colour:43,tooltip:'Titik awal program kendali kendaraan'},
 {type:'pilar_speed',message0:'jaga kecepatan %1 km/jam',args0:[{type:'field_number',name:'NUM',value:40,min:0,max:100,precision:1}],previousStatement:null,nextStatement:null,colour:202},
 {type:'pilar_speed_expr',message0:'atur kecepatan %1 km/jam',args0:[{type:'input_value',name:'VALUE',check:'Number'}],previousStatement:null,nextStatement:null,colour:202,tooltip:'Kecepatan dapat dihitung dari sensor atau rumus'},
 {type:'pilar_wait',message0:'tunggu %1 detik',args0:[{type:'field_number',name:'NUM',value:1,min:.1,max:90,precision:.1}],previousStatement:null,nextStatement:null,colour:43},
 {type:'pilar_wait_until',message0:'tunggu sampai %1',args0:[{type:'input_value',name:'COND',check:'Boolean'}],message1:'maksimum %1 detik',args1:[{type:'field_number',name:'TIME',value:30,min:1,max:90,precision:1}],previousStatement:null,nextStatement:null,colour:43,tooltip:'Menunggu kondisi dengan batas waktu, tidak membekukan aplikasi'},
 {type:'pilar_distance',message0:'tempuh %1 meter',args0:[{type:'field_number',name:'NUM',value:40,min:1,max:1000,precision:1}],previousStatement:null,nextStatement:null,colour:43,tooltip:'Melanjutkan kendali aktif hingga jarak tercapai, maksimum 90 detik'},
 {type:'pilar_brake',message0:'rem penuh',previousStatement:null,nextStatement:null,colour:355},
 {type:'pilar_lane',message0:'ikuti lajur %1',args0:[{type:'field_dropdown',name:'LANE',options:[['kiri','L'],['kanan','R']]}],previousStatement:null,nextStatement:null,colour:202,tooltip:'Lane keeping dengan kemudi tertutup, bukan teleportasi'},
 {type:'pilar_steer',message0:'setir %1 %2 %%',args0:[{type:'field_dropdown',name:'DIR',options:[['kiri','L'],['kanan','R']]},{type:'field_number',name:'STRENGTH',value:35,min:5,max:100,precision:5}],message1:'selama %1 detik',args1:[{type:'field_number',name:'TIME',value:1.0,min:.1,max:5,precision:.1}],previousStatement:null,nextStatement:null,colour:202},
 {type:'pilar_weather',message0:'atur jalan %1',args0:[{type:'field_dropdown',name:'SURFACE',options:[['kering','dry'],['basah','wet'],['licin','slip']]}],previousStatement:null,nextStatement:null,colour:202},
 {type:'pilar_auto',message0:'autopilot %1 km/jam',args0:[{type:'field_number',name:'SPEED',value:55,min:5,max:100,precision:1}],message1:'lajur %1 · hambatan %2',args1:[{type:'field_dropdown',name:'LANE',options:[['kiri','L'],['kanan','R']]},{type:'field_dropdown',name:'AVOID',options:[['berhenti aman','NO'],['hindari jika aman','YES']]}],previousStatement:null,nextStatement:null,colour:263,tooltip:'Aktifkan lane keep, ACC, AEB, dan pengurangan kecepatan di tikungan. Hambatan pada jalan latihan saja.'},
 {type:'pilar_acc',message0:'ACC hingga %1 km/jam',args0:[{type:'field_number',name:'SPEED',value:50,min:5,max:100,precision:1}],message1:'jarak minimum %1 m',args1:[{type:'field_number',name:'GAP',value:7,min:3,max:30,precision:1}],previousStatement:null,nextStatement:null,colour:263,tooltip:'Adaptive cruise: sesuaikan kecepatan agar berhenti sebelum rintangan'},
 {type:'pilar_aeb',message0:'rem darurat otomatis %1',args0:[{type:'field_dropdown',name:'ON',options:[['aktif','ON'],['nonaktif','OFF']]}],previousStatement:null,nextStatement:null,colour:263,tooltip:'Automatic Emergency Braking memakai kecepatan dan koefisien gesek'},
 {type:'pilar_curve',message0:'adaptasi kecepatan tikungan %1',args0:[{type:'field_dropdown',name:'ON',options:[['aktif','ON'],['nonaktif','OFF']]}],previousStatement:null,nextStatement:null,colour:263},
 {type:'pilar_avoid',message0:'hindari rintangan bila lajur aman %1',args0:[{type:'field_dropdown',name:'ON',options:[['aktif','ON'],['nonaktif','OFF']]}],previousStatement:null,nextStatement:null,colour:263,tooltip:'Periksa lajur kanan, lewati rintangan statis, kembali ke lajur kiri'},
 {type:'pilar_repeat',message0:'ulangi %1 kali',args0:[{type:'field_number',name:'TIMES',value:30,min:1,max:300,precision:1}],message1:'lakukan %1',args1:[{type:'input_statement',name:'DO'}],previousStatement:null,nextStatement:null,colour:43},
 {type:'pilar_if',message0:'jika sensor depan < %1 m',args0:[{type:'field_number',name:'DIST',value:18,min:3,max:180,precision:1}],message1:'lakukan %1',args1:[{type:'input_statement',name:'DO'}],message2:'jika tidak %1',args2:[{type:'input_statement',name:'ELSE'}],previousStatement:null,nextStatement:null,colour:125},
 {type:'pilar_decide',message0:'jika %1',args0:[{type:'input_value',name:'COND',check:'Boolean'}],message1:'lakukan %1',args1:[{type:'input_statement',name:'DO'}],message2:'jika tidak %1',args2:[{type:'input_statement',name:'ELSE'}],previousStatement:null,nextStatement:null,colour:125,tooltip:'Rangkai sensor dengan perbandingan dan logika'},
 {type:'pilar_sensor',message0:'sensor %1',args0:[{type:'field_dropdown',name:'VALUE',options:[['jarak depan (m)','DIST'],['kecepatan (km/j)','SPEED'],['prediksi jarak rem (m)','STOP'],['setir (°)','STEER'],['posisi lateral (m)','LATERAL'],['percepatan lateral (g)','LATG'],['koefisien gesek μ','MU'],['batas tikungan (km/j)','CURVE'],['waktu ke hambatan (s)','TTC'],['jarak tempuh (m)','TRAVEL'],['kecepatan efektif (km/j)','TARGET']]}],output:'Number',colour:125,tooltip:'Nilai numerik aktual simulator; jarak tanpa hambatan dibatasi 999 m'},
 {type:'pilar_lane_clear',message0:'lajur %1 aman sejauh %2 m?',args0:[{type:'field_dropdown',name:'LANE',options:[['kanan','R'],['kiri','L']]},{type:'field_number',name:'DIST',value:35,min:5,max:180,precision:1}],output:'Boolean',colour:125},
 {type:'pilar_log',message0:'catat %1',args0:[{type:'input_value',name:'VALUE',check:'Number'}],message1:'label %1',args1:[{type:'field_input',name:'LABEL',text:'pengamatan'}],previousStatement:null,nextStatement:null,colour:29,tooltip:'Catat hasil eksperimen dengan waktu, kecepatan, dan posisi; dapat diunduh sebagai CSV'},
 {type:'pilar_stop',message0:'hentikan program & kendaraan',previousStatement:null,colour:355}
]);
const blockTheme=Blockly.Theme.defineTheme('pilar',{base:Blockly.Themes.Classic,componentStyles:{workspaceBackgroundColour:'#19272a',toolboxBackgroundColour:'#182a2c',toolboxForegroundColour:'#e4f2e8',flyoutBackgroundColour:'#253b3b',flyoutForegroundColour:'#e5f4ec',flyoutOpacity:1,scrollbarColour:'#6b8f82',insertionMarkerColour:'#b8e7bd',insertionMarkerOpacity:.5,scrollbarOpacity:.55,cursorColour:'#c5e6ce'}});
const tb=(type,extra={})=>({kind:'block',type,...extra});
const cat=(name,colour,contents)=>({kind:'category',name,colour,contents});
const toolbox={kind:'categoryToolbox',contents:[
 cat('Program','#c89735',[tb('pilar_start'),tb('pilar_repeat'),tb('pilar_wait'),tb('pilar_wait_until'),tb('pilar_distance'),tb('pilar_stop')]),
 cat('Kendaraan','#4b83a6',[tb('pilar_speed'),tb('pilar_speed_expr'),tb('pilar_lane'),tb('pilar_steer'),tb('pilar_brake'),tb('pilar_weather')]),
 cat('Autopilot','#8666be',[tb('pilar_auto'),tb('pilar_wildlife_policy'),tb('pilar_wildlife_spawn'),tb('pilar_acc'),tb('pilar_aeb'),tb('pilar_curve'),tb('pilar_avoid')]),
 cat('Sensor & logika','#55965a',[tb('pilar_sensor'),tb('pilar_wildlife'),tb('pilar_lane_clear'),tb('pilar_if'),tb('pilar_decide'),tb('logic_compare'),tb('logic_operation'),tb('logic_negate'),tb('logic_boolean')]),
 cat('Hitung & data','#b78546',[tb('math_number'),tb('math_arithmetic'),tb('pilar_log',{inputs:{VALUE:{shadow:{type:'math_number',fields:{NUM:0}}}}})])
]};
let workspace=null,driveLog=[];
const B=(type,fields={},inputs={})=>({type,fields,inputs:Object.fromEntries(Object.entries(inputs).filter(([,v])=>v).map(([k,v])=>[k,{block:v}]))});
const chain=(...blocks)=>{for(let i=0;i<blocks.length-1;i++)blocks[i].next={block:blocks[i+1]};return blocks[0]};
const sensorBlock=v=>B('pilar_sensor',{VALUE:v}), numberBlock=n=>B('math_number',{NUM:n});
const sampleInfo={
 wildlife:'AI berbasis aturan: sensor satwa, kurangi kecepatan, tahan lajur, rem dan lanjut setelah satwa menyeberang. Catat TTC serta jarak aman.',
 auto:'Kendali adaptif: menjaga lajur dan kecepatan, berhenti sebelum penghalang.',
 avoid:'Lane keeping, sensor lajur, pindah kanan untuk melewati rintangan, lalu kembali kiri.',
 aeb:'Susun logika sendiri: bandingkan jarak depan dengan prediksi jarak pengereman + margin.',
 curve:'Kecepatan otomatis menurun pada tikungan dan permukaan basah; catat data.',
 lane:'Pindah lajur dengan kemudi proporsional dan amati sudut setir.'
};
function preset(name='auto'){
 let program;
 const stop=()=>B('pilar_stop'),wait=t=>B('pilar_wait',{NUM:t}),speed=n=>B('pilar_speed',{NUM:n});
 const lane=v=>B('pilar_lane',{LANE:v}),repeat=(n,body)=>B('pilar_repeat',{TIMES:n},{DO:body});
 const log=(v,label)=>B('pilar_log',{LABEL:label},{VALUE:sensorBlock(v)});
 const auto=avoid=>B('pilar_auto',{SPEED:55,LANE:'L',AVOID:avoid?'YES':'NO'});
 if(name==='wildlife')program=chain(B('pilar_auto',{SPEED:45,LANE:'L',AVOID:'NO'}),B('pilar_wildlife_policy',{ON:'ON'}),wait(4),B('pilar_wildlife_spawn'),repeat(65,chain(B('pilar_decide',{}, {COND:B('pilar_wildlife'),DO:log('TTC','satwa · TTC'),ELSE:log('DIST','jalur · jarak')}),wait(.75))),stop());
 else if(name==='avoid')program=chain(auto(true),repeat(50,chain(log('LATERAL','posisi lajur'),wait(1))),stop());
 else if(name==='aeb'){
  const cond=B('logic_compare',{OP:'LTE'},{A:sensorBlock('DIST'),B:B('math_arithmetic',{OP:'ADD'},{A:sensorBlock('STOP'),B:numberBlock(8)})});
  program=chain(B('pilar_weather',{SURFACE:'dry'}),speed(48),repeat(100,chain(B('pilar_decide',{}, {COND:cond,DO:B('pilar_brake'),ELSE:speed(48)}),log('DIST','jarak depan'),wait(.4))),stop());
 }else if(name==='curve')program=chain(B('pilar_weather',{SURFACE:'wet'}),speed(75),B('pilar_curve',{ON:'ON'}),B('pilar_aeb',{ON:'ON'}),repeat(40,chain(log('CURVE','batas tikungan'),wait(1))),stop());
 else if(name==='lane')program=chain(speed(40),wait(3),lane('R'),wait(6),log('STEER','sudut setir'),lane('L'),wait(6),stop());
 else program=chain(auto(false),repeat(40,chain(log('DIST','jarak sensor'),wait(1))),stop());
 return {blocks:{languageVersion:0,blocks:[{...chain(B('pilar_start'),program),x:18,y:20}]}};
}
function renderDriveLog(){
 $('logCount').textContent=driveLog.length+' catatan';
 $('logLast').textContent=driveLog.length?driveLog.at(-1).label+' · '+driveLog.at(-1).value.toFixed(2)+' · '+driveLog.at(-1).time.toFixed(1)+' s':'Belum ada catatan';
 $('exportLog').disabled=!driveLog.length;
}
function initBlockly(){
 if(workspace)return;
 workspace=Blockly.inject('blocklyDiv',{toolbox,theme:blockTheme,trashcan:false,sounds:false,move:{scrollbars:true,drag:true,wheel:true},zoom:{controls:false,wheel:true,startScale:compactDevice()?.59:.83,maxScale:1.5,minScale:.32,scaleSpeed:1.15},media:'data:,',renderer:'zelos'});
 let loaded=false;try{const saved=localStorage.getItem('pilar-ciremai-blocks-v5')||localStorage.getItem('pilar-ciremai-blocks');if(saved){Blockly.serialization.workspaces.load(JSON.parse(saved),workspace);loaded=true}}catch{}
 if(!loaded)sampleProgram();
 workspace.addChangeListener(()=>{$('blockCount').textContent=workspace.getAllBlocks(false).length+' blok';try{localStorage.setItem('pilar-ciremai-blocks-v5',JSON.stringify(Blockly.serialization.workspaces.save(workspace)))}catch{}});
 $('blockCount').textContent=workspace.getAllBlocks(false).length+' blok';requestAnimationFrame(()=>Blockly.svgResize(workspace));renderDriveLog();
}
function sampleProgram(){
 if(!workspace)return;if(runner)endProgram('Mengganti contoh');
 workspace.clear();Blockly.serialization.workspaces.load(preset($('scenario').value),workspace);$('scenarioHint').textContent=sampleInfo[$('scenario').value];
 requestAnimationFrame(()=>{Blockly.svgResize(workspace);workspace.zoomToFit();});
}
function sensorValue(v){
 const dist=Math.min(999,distanceSensor());
 switch(v){
 case 'DIST':return dist;case 'SPEED':return state.v*3.6;case 'STOP':return stoppingDistance(state.v,MU[surface]);
 case 'STEER':return state.steer*180/Math.PI;case 'LATERAL':return state.l;case 'LATG':return state.latAccel/9.81;
 case 'MU':return MU[surface];case 'CURVE':return Math.min(120,safeCurveSpeed(upcomingCurvature(),MU[surface]));
 case 'TTC':return Math.min(999,dist/Math.max(.01,state.v));case 'TRAVEL':return state.traveled;
 case 'TARGET':return state.targetEffective;default:return 0;
 }
}
function valueOf(b,depth=0){
 if(!b||depth>40)return 0;
 const x=name=>valueOf(b.getInputTargetBlock(name),depth+1);
 const n=name=>Number(x(name))||0;
 switch(b.type){
 case 'pilar_wildlife':return wildlifeNear();
 case 'pilar_sensor':return sensorValue(b.getFieldValue('VALUE'));
 case 'pilar_lane_clear':return distanceAt(state.s,b.getFieldValue('LANE')==='L'?-1.8:1.8)>Number(b.getFieldValue('DIST'));
 case 'math_number':return Number(b.getFieldValue('NUM'))||0;
 case 'math_arithmetic':{const a=n('A'),c=n('B');switch(b.getFieldValue('OP')){case 'ADD':return a+c;case 'MINUS':return a-c;case 'MULTIPLY':return a*c;case 'DIVIDE':return c?a/c:0;case 'POWER':return clamp(Math.pow(a,c)||0,-1e6,1e6)}break;}
 case 'logic_compare':{const a=n('A'),c=n('B');switch(b.getFieldValue('OP')){case 'EQ':return a===c;case 'NEQ':return a!==c;case 'LT':return a<c;case 'LTE':return a<=c;case 'GT':return a>c;case 'GTE':return a>=c}break;}
 case 'logic_operation':return b.getFieldValue('OP')==='AND'?Boolean(x('A')&&x('B')):Boolean(x('A')||x('B'));
 case 'logic_negate':return !x('BOOL');
 case 'logic_boolean':return b.getFieldValue('BOOL')==='TRUE';
 }
 return 0;
}
function *execute(block,depth=0){
 if(depth>35)return;
 for(let b=block;b;b=b.getNextBlock()){
  yield {op:'highlight',block:b};const f=k=>b.getFieldValue(k),n=k=>Number(f(k)),input=k=>b.getInputTargetBlock(k);
  switch(b.type){
   case 'pilar_speed':yield{op:'speed',value:n('NUM')};break;
   case 'pilar_speed_expr':yield{op:'speed',value:Number(valueOf(input('VALUE')))||0};break;
   case 'pilar_wait':yield{op:'wait',value:n('NUM')};break;
   case 'pilar_wait_until':{const begin=state.elapsed;for(let k=0;k<950&&!valueOf(input('COND'))&&state.elapsed-begin<n('TIME');k++)yield{op:'wait',value:.1};break}
   case 'pilar_distance':yield{op:'distance',value:n('NUM')};break;
   case 'pilar_brake':yield{op:'brake'};break;
   case 'pilar_lane':yield{op:'lane',value:f('LANE')};break;
   case 'pilar_steer':yield{op:'steer',value:(f('DIR')==='L'?-1:1)*n('STRENGTH')/100};yield{op:'wait',value:n('TIME')};yield{op:'steerEnd'};break;
   case 'pilar_weather':yield{op:'weather',value:f('SURFACE')};break;
   case 'pilar_wildlife_policy':yield{op:'wildlifePolicy',on:f('ON')==='ON'};break;
   case 'pilar_wildlife_spawn':yield{op:'wildlifeSpawn'};break;
   case 'pilar_auto':yield{op:'auto',speed:n('SPEED'),lane:f('LANE'),avoid:f('AVOID')==='YES'};break;
   case 'pilar_acc':yield{op:'acc',speed:n('SPEED'),gap:n('GAP')};break;
   case 'pilar_aeb':yield{op:'aeb',on:f('ON')==='ON'};break;
   case 'pilar_curve':yield{op:'curve',on:f('ON')==='ON'};break;
   case 'pilar_avoid':yield{op:'avoid',on:f('ON')==='ON'};break;
   case 'pilar_log':yield{op:'log',label:String(f('LABEL')||'data').slice(0,60),value:Number(valueOf(input('VALUE')))||0};break;
   case 'pilar_repeat':for(let i=0;i<Math.min(300,n('TIMES'));i++){yield{op:'loop'};yield*execute(input('DO'),depth+1)}break;
   case 'pilar_if':yield*execute(input(distanceSensor()<n('DIST')?'DO':'ELSE'),depth+1);break;
   case 'pilar_decide':yield*execute(input(valueOf(input('COND'))?'DO':'ELSE'),depth+1);break;
   case 'pilar_stop':yield{op:'stop'};return;
  }
 }
}
function startProgram(){
 if(!worldReady)return;initBlockly();const roots=workspace.getTopBlocks(false).filter(b=>b.type==='pilar_start');
 if(roots.length!==1||!roots[0].getNextBlock()){toast('Gunakan tepat satu blok awal dan sambungkan instruksi.');return}
 if(trial){trial=null;if(obstacle)obstacle.visible=$('obstacle').checked;$('trialRun').disabled=false;lockTrialControls(false);$('trialState').textContent='Percobaan dibatalkan'}
 if(runner)endProgram('Program diulang');keys.clear();state.mode='program';clearAssists(state);state.lane=state.l<0?-1.8:1.8;state.brake=false;state.target=0;
 driveLog=[];renderDriveLog();runner={gen:execute(roots[0].getNextBlock()),wait:0,count:0,until:null};$('run').disabled=true;$('stopProg').disabled=false;$('runState').textContent='Program berjalan';toast('Program Blockly dijalankan');if(compactDevice())selectTab('drive',false)
}
function programTick(dt){
 if(!runner)return;
 if(runner.until){if(state.traveled<runner.until.d&&state.elapsed<runner.until.t)return;runner.until=null}
 if(runner.wait>0){runner.wait-=dt;return}
 let i=0;
 while(runner&&i++<40){
  const n=runner.gen.next();if(n.done){endProgram('Program selesai');return}
  if(++runner.count>40000){endProgram('Batas instruksi tercapai');state.brake=true;return}
  const x=n.value;
  switch(x.op){
   case 'highlight':workspace.highlightBlock(x.block.id);break;
   case 'speed':state.target=clamp(x.value,0,100);state.brake=false;$('runState').textContent='Jaga '+state.target+' km/jam';break;
   case 'brake':state.brake=true;state.target=0;$('runState').textContent='Rem penuh';break;
   case 'lane':state.lane=x.value==='L'?-1.8:1.8;state.programSteer=null;$('runState').textContent='Ikuti lajur '+(x.value==='L'?'kiri':'kanan');break;
   case 'steer':state.programSteer=x.value;$('runState').textContent='Setir '+Math.round(x.value*100)+'%';break;
   case 'steerEnd':state.programSteer=null;state.lane=state.l<0?-1.8:1.8;break;
   case 'weather':setWeather(x.value);break;
   case 'wildlifePolicy':state.wildlifeSafety=x.on;break;
   case 'wildlifeSpawn':$('wildlife').checked=true;spawnWildlife(true);break;
   case 'auto':enableAutonomy(state,{speed:x.speed,lane:x.lane==='L'?-1.8:1.8,avoid:x.avoid});$('runState').textContent='Autopilot aktif';break;
   case 'acc':state.accEnabled=true;state.gap=clamp(x.gap,3,30);state.target=clamp(x.speed,0,100);state.brake=false;$('runState').textContent='ACC aktif';break;
   case 'aeb':state.aebEnabled=x.on;if(!x.on)state.aebLatched=false;break;
   case 'curve':state.curveEnabled=x.on;break;
   case 'avoid':state.avoidEnabled=x.on;state.avoidPhase='idle';break;
   case 'log':driveLog.push({time:state.elapsed,label:x.label,value:clamp(x.value,-1e6,1e6),speed:state.v*3.6,lateral:state.l,steer:state.steer*180/Math.PI,mode:state.controller});if(driveLog.length>1500)driveLog.shift();renderDriveLog();break;
   case 'distance':runner.until={d:state.traveled+Math.max(1,x.value),t:state.elapsed+90};return;
   case 'wait':runner.wait=Math.max(.1,x.value);return;
   case 'loop':runner.wait=.025;return;
   case 'stop':endProgram('Program selesai — kendaraan direm');state.brake=true;return;
  }
 }
}
function exportDriveLog(){
 const esc=x=>'"'+String(x).replaceAll('"','""')+'"';
 download('PILAR-Autonomous-Data.csv','\uFEFF'+['Waktu_s,Label,Nilai,Kecepatan_km_j,Posisi_lateral_m,Steer_deg,Kendali',...driveLog.map(r=>[r.time.toFixed(2),esc(r.label),r.value.toFixed(4),r.speed.toFixed(2),r.lateral.toFixed(3),r.steer.toFixed(2),esc(r.mode)].join(','))].join('\r\n'),'text/csv;charset=utf-8');
}
function selectTab(name,open=name!=='drive'||!compactDevice()){document.body.classList.toggle('panel-open',open);document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('active',p.id===name));$('side').classList.toggle('wide',name==='code');if(name==='code'){initBlockly();setTimeout(()=>Blockly.svgResize(workspace),20)}resize();if(name==='drive')drawGraph()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(b.dataset.tab==='drive'&&compactDevice())selectTab('drive',false);else if(b.classList.contains('active')&&document.body.classList.contains('panel-open'))document.body.classList.remove('panel-open');else selectTab(b.dataset.tab);requestAnimationFrame(resize)});
$('panelClose').onclick=()=>{document.body.classList.remove('panel-open');requestAnimationFrame(resize)};
$('panelToggle').onclick=()=>{if(compactDevice()&&!document.body.classList.contains('panel-open'))selectTab('drive',true);else document.body.classList.toggle('panel-open');if(workspace)setTimeout(()=>Blockly.svgResize(workspace),60);requestAnimationFrame(resize)};
if(innerWidth>900)document.body.classList.add('panel-open');
$('run').onclick=startProgram;$('stopProg').onclick=()=>{endProgram('Dihentikan');state.target=0;state.brake=true};$('stopProg').disabled=true;$('sample').onclick=sampleProgram;$('scenario').onchange=()=>{$('scenarioHint').textContent=sampleInfo[$('scenario').value]};$('exportLog').onclick=exportDriveLog;$('zoomOut').onclick=()=>workspace?.zoomCenter(-1);$('zoomFit').onclick=()=>workspace?.zoomToFit();$('zoomIn').onclick=()=>workspace?.zoomCenter(1);
$('vehicleSelect').onchange=e=>selectVehicle(e.target.value);$('atmosphere').onchange=e=>{atmosphere=e.target.value;setWeather(atmosphere==='rain'?'wet':atmosphere==='fog'?'slip':'dry',true)};$('wildlife').onchange=()=>{if(!$('wildlife').checked)clearHazard();renderDirty=true};$('aiExit').onclick=()=>{$('manual').click();renderDirty=true};$('reset').onclick=()=>resetState();$('weather').onchange=e=>setWeather(e.target.value);$('mass').oninput=e=>{state.m=+e.target.value;$('massVal').textContent=state.m+' kg'};$('quality').onchange=e=>setQuality(e.target.value);$('obstacle').onchange=e=>{if(obstacle){obstacle.visible=e.target.checked;renderDirty=true}};
$('manual').onclick=()=>{if(runner)endProgram('Kendali manual');if(trial){trial=null;if(obstacle)obstacle.visible=$('obstacle').checked;$('trialRun').disabled=false;lockTrialControls(false);$('trialState').textContent='Percobaan dibatalkan'}state.mode='manual';clearAssists(state);state.brake=false;toast('Mode manual')};$('cruise').onclick=()=>{if(runner)endProgram('Kendali manual');state.mode='cruise';clearAssists(state);state.lane=state.l<0?-1.8:1.8;state.target=40;state.brake=false;toast('Kendali kecepatan 40 km/jam')};$('autopilot').onclick=()=>{if(runner)endProgram('Autopilot langsung');state.mode='cruise';enableAutonomy(state,{speed:60,lane:state.l<0?-1.8:1.8,avoid:true});toast('Autopilot: jaga lajur · rem aman · hindari penghalang · beri jalan satwa');renderDirty=true;hud(performance.now())};$('brake').onclick=()=>{if(runner)endProgram('Rem manual');state.brake=true;state.target=0;toast('Rem penuh')};$('stop').onclick=()=>{if(runner)endProgram('Dihentikan');state.mode='cruise';state.target=0;state.brake=true};
$('camera').onclick=()=>{cameraMode=(cameraMode+1)%cameraNames.length;$('camera').textContent='Kamera: '+cameraNames[cameraMode];if(worldReady){placeCar(0,true);renderDirty=true}};
$('sound').onclick=toggleSound;$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
$('trialRun').onclick=startTrial;$('exportCSV').onclick=()=>download('PILAR-Ciremai-Data.csv','\uFEFF'+csv(),'text/csv;charset=utf-8');
$('clearTrials').onclick=()=>{records=[];renderTrials();$('trialDistance').textContent='—';$('trialIdeal').textContent='—'};
$('saveReport').onclick=()=>download('PILAR-Ciremai-Laporan.txt','PILAR · Ciremai Drive Lab\n\nHipotesis:\n'+$('hyp').value+'\n\nData:\n'+csv()+'\n\nKesimpulan:\n'+$('conclusion').value+'\n\nModel edukatif: bicycle model kinematik dan gaya longitudinal; koefisien gesek ilustratif, bukan kalibrasi kendaraan nyata.','text/plain;charset=utf-8');
const keyName=k=>({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'}[k]||k.toLowerCase());
addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable||e.target.closest?.('.blocklyWidgetDiv'))return;const k=keyName(e.key);if(k==='c'){if(!e.repeat)$('camera').click();return}if(!['w','a','s','d',' '].includes(k))return;if($('code').classList.contains('active')&&e.target.closest?.('#blocklyDiv')&&k!==' ')return;e.preventDefault();if(!worldReady)return;if(runner)endProgram('Diambil alih manual');if(trial){trial=null;if(obstacle)obstacle.visible=$('obstacle').checked;$('trialRun').disabled=false;lockTrialControls(false);$('trialState').textContent='Percobaan dibatalkan'}state.mode='manual';clearAssists(state);state.brake=false;keys.add(k)});
addEventListener('keyup',e=>keys.delete(keyName(e.key)));
function releaseControls(){keys.clear();document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('pressed'))}
addEventListener('blur',releaseControls);
document.querySelectorAll('[data-key]').forEach(b=>{
 const stop=()=>{keys.delete(b.dataset.key);b.classList.remove('pressed')};
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(!worldReady)return;b.setPointerCapture(e.pointerId);if(runner)endProgram('Kendali manual');
 if(trial){trial=null;if(obstacle)obstacle.visible=$('obstacle').checked;$('trialRun').disabled=false;lockTrialControls(false);$('trialState').textContent='Percobaan dibatalkan'}
 state.mode='manual';clearAssists(state);state.brake=false;keys.add(b.dataset.key);b.classList.add('pressed')});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,stop);
});
addEventListener('resize',resize);new ResizeObserver(resize).observe($('scene'));document.addEventListener('visibilitychange',()=>{releaseControls();last=performance.now();lastRender=last;renderDirty=true;if(gain)gain.gain.setTargetAtTime(document.hidden?0:(soundOn?.05:0),ac.currentTime,.05)});
window.PILAR_SIM={state,routeD,distanceSensor,resetState,startTrial,startProgram,setWeather,get records(){return records},get hazard(){return hazard},spawnWildlife,selectVehicle,get ready(){return worldReady},get renderer(){return renderer},get workspace(){return workspace},get driveLog(){return driveLog},get wheels(){return wheels},get carRoot(){return root},get carBody(){return bodyVisual},get scene(){return scene},get camera(){return camera},get quality(){return quality}};
buildWorld().catch(e=>{console.error(e);$('loadmsg').textContent='Tidak dapat memulai renderer: '+e.message;$('loadbar').style.background='#ed846c';$('loadbar').style.width='100%';$('renderStatus').textContent='Renderer gagal';});
