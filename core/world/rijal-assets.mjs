// Developer-supplied original mesh pack. Local-only GLB loading.
// Vehicle source faces -Z; PILAR road/physics expects +Z. The mesh envelope
// is fitted inside the existing collision footprint, keeping wheel pivots.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const RIJAL_CARS=Object.freeze([
  {near:'car-lite3.glb',far:'car-lite2.glb',style:'coupe'},
  {near:'car-lite5.glb',far:'car-lite4.glb',style:'coupe'},
  {near:'car-lite6.glb',style:'coupe'},
  {near:'car-lite7.glb',style:'hatch'},
  {near:'car-lite8.glb',style:'hatch'},
  {near:'car-lite9.glb',style:'van'}
]);
export const RIJAL_LAND=['cadas.glb','cadas2.glb','benteng-old.glb'];
const palettes=[0x59788c,0xa24536,0x8e9294,0x535c50,0xc6c3b7,0x2f444c];
// Source mesh has just body & wheel materials. Use a soft procedural finish,
// local to the original mesh, for cabin glass and lamps; no painted decals
// floating above geometry. Window mapping is stylised, not factory trim.
function bodyMaterial(mesh,box,style,hex){
 const m=new T.MeshPhysicalMaterial({color:hex,roughness:.34,metalness:.56,clearcoat:.6,clearcoatRoughness:.22});
 const local=mesh.matrixWorld.clone(),normal=new T.Matrix3().getNormalMatrix(local);
 const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
 const van=style==='van'?1:0,hatch=style==='hatch'?1:0;
 m.onBeforeCompile=sh=>{
  sh.uniforms.ijModel={value:local};sh.uniforms.ijNormal={value:normal};sh.uniforms.ijCenter={value:center};sh.uniforms.ijSize={value:size};
  sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
  uniform mat4 ijModel;uniform mat3 ijNormal;uniform vec3 ijCenter,ijSize;
  varying vec3 ijP,ijN;`).replace('#include <begin_vertex>',`#include <begin_vertex>
  ijP=((ijModel*vec4(position,1.)).xyz-ijCenter)/ijSize;
  ijN=normalize(ijNormal*normal);`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
  varying vec3 ijP,ijN;
  float ijBand(float v,float lo,float hi){return smoothstep(lo,lo+.013,v)*(1.-smoothstep(hi-.013,hi,v));}
  `).replace('#include <color_fragment>',`#include <color_fragment>
  vec3 q=ijP;vec3 n=normalize(ijN);
  float y=q.y+.5,x=abs(q.x),z=q.z;
  float tall=${van.toFixed(1)}, hatch=${hatch.toFixed(1)};
  // Negative Z is the nose in the source coordinate system.
  float top=.91, back=mix(.235,.39,max(tall,hatch));
  float topSide=mix(.91,.93,tall);
  float side=ijBand(y,mix(.64,.60,max(tall,hatch)),topSide)
      *ijBand(z,mix(-.16,-.22,tall),back)
      *smoothstep(.35,.68,abs(n.x))*smoothstep(.27,.34,x);
  // Darken sloping cabin faces, not the horizontal roof or bonnet.
  float front=ijBand(y,.67,.94)*ijBand(z,-.27,-.04)
      *smoothstep(.35,.58,-n.z)*(1.-smoothstep(.29,.38,x));
  float rear=ijBand(y,.63,.94)*ijBand(z,.05,mix(.30,.48,max(tall,hatch)))
      *smoothstep(.28,.55,n.z)*(1.-smoothstep(.30,.39,x));
  float pillar=1.-ijBand(z,.035,.055)*smoothstep(.5,.8,abs(n.x));
  float glass=clamp(max(max(front,rear),side*pillar),0.,1.);
  float tail=ijBand(y,.39,.49)*smoothstep(.37,.46,z)*smoothstep(.22,.34,x)*smoothstep(.2,.6,n.z);
  float head=ijBand(y,.41,.56)*smoothstep(.35,.45,-z)*smoothstep(.23,.34,x)*smoothstep(.15,.55,-n.z);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.055,.069),glass*.95);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.026,.015),tail);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.73,.75),head);
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=mix(roughnessFactor,.19,glass);`).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
  metalnessFactor=mix(metalnessFactor,.20,glass);`);
 };
 m.customProgramCacheKey=()=> 'rijal-cabin-v1-'+style;return m;
}
function prepareCar(source,style,color,name){
 source.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(source),size=box.getSize(new T.Vector3());
 // Never exceed the 2.04×4.58 m collision body in city-drive.mjs.
 const f=Math.min(2.02/size.x,4.55/size.z),center=box.getCenter(new T.Vector3());
 const model=source.clone(true);model.updateMatrixWorld(true);
 model.traverse(o=>{
  if(!o.isMesh)return;
  if(o.name==='body'||o.parent?.name==='body')o.material=bodyMaterial(o,box,style,color);
  else{o.material=new T.MeshStandardMaterial({color:0x26282a,roughness:.78,metalness:.08})}
  o.castShadow=false;o.receiveShadow=true;
 });
 const aligned=new T.Group();model.scale.multiplyScalar(f);model.position.sub(new T.Vector3(center.x*f,box.min.y*f,center.z*f));aligned.add(model);aligned.rotation.y=Math.PI;
 aligned.name=name;aligned.userData.asset=name;aligned.updateMatrixWorld(true);
 return aligned;
}
export async function loadRijalFleet(assetURL){
 const loader=new GLTFLoader();
 const names=[...new Set(RIJAL_CARS.flatMap(x=>[x.near,x.far].filter(Boolean)))];
 const models=new Map();
 await Promise.all(names.map(async name=>{try{models.set(name,(await loader.loadAsync(assetURL(name))).scene)}catch(e){console.warn('Aset NPC tidak tersedia:',name,e.message)}}));
 return models;
}
export function makeRijalTraffic(fleet,id){
 const spec=RIJAL_CARS[id%RIJAL_CARS.length],source=fleet.get(spec.near)||fleet.get(spec.far);
 if(!source)return null;
 // Cache one prototype per variant, colour and LOD. Clones share GPU buffers.
 const color=palettes[id%palettes.length],g=new T.Group();
 g.name='Traffic car '+id;g.userData.trafficKind='car';g.userData.style=spec.style;g.userData.asset=spec.near;g.userData.wheels=[];g.userData.lowWheels=[];
 const make=(name,src,list)=>{
  const key=name+'#'+color;
  if(!fleet.has(key))fleet.set(key,prepareCar(src,spec.style,color,name));
  const o=fleet.get(key).clone(true);o.updateMatrixWorld(true);
  o.traverse(n=>{if(/^wheel_[0-3]$/.test(n.name)){const b=new T.Box3().setFromObject(n),r=b.getSize(new T.Vector3()).y/2;list.push(n);n.userData.rollDir=-1;n.userData.rollRadius=r;}});
  g.add(o);return o;
 };
 g.userData.near=make(spec.near,source,g.userData.wheels);
 g.userData.far=spec.far&&fleet.has(spec.far)?make(spec.far,fleet.get(spec.far),g.userData.lowWheels):null;
 if(g.userData.far)g.userData.far.visible=false;
 return g;
}
// Ground-contact normalized geology/architecture. The artist model has plain
// metallic clay; use non-metallic stone, multiscale 3D noise for veins/weathering.
function stoneMaterial(color,fort=false){
 const m=new T.MeshStandardMaterial({color,roughness:.96,metalness:0});
 m.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 stoneP;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nstoneP=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
  varying vec3 stoneP;
  float stHash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
  float stNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(stHash(i),stHash(i+vec3(1,0,0)),f.x),mix(stHash(i+vec3(0,1,0)),stHash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(stHash(i+vec3(0,0,1)),stHash(i+vec3(1,0,1)),f.x),mix(stHash(i+vec3(0,1,1)),stHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
  `).replace('#include <color_fragment>',`#include <color_fragment>
  float coarse=stNoise(stoneP*1.4), grain=stNoise(stoneP*23.), layer=stNoise(stoneP*vec3(1.1,5.5,1.1));
  diffuseColor.rgb*=.64+.45*coarse+.18*grain+.16*layer;
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.65,.8,.46),smoothstep(.60,.87,stNoise(stoneP*.46))*.65);
  `);
 };m.customProgramCacheKey=()=> 'rijal-weathered-stone-v1';return m;
}
export async function loadRijalTerrain(assetURL){
 const loader=new GLTFLoader(), result=new Map();
 await Promise.all(RIJAL_LAND.map(async name=>{try{
  const scene=(await loader.loadAsync(assetURL(name))).scene, box=new T.Box3().setFromObject(scene),c=box.getCenter(new T.Vector3());
  const mat=stoneMaterial(name==='cadas.glb'?0x8b8070:name==='cadas2.glb'?0x717c76:0x817d6b,name==='benteng-old.glb');
  scene.traverse(o=>{if(o.isMesh){o.material=mat;o.castShadow=name!=='benteng-old.glb';o.receiveShadow=true}});
  // Parent preserves the source hierarchy and centers the base at Y=0.
  const g=new T.Group();scene.position.sub(new T.Vector3(c.x,box.min.y,c.z));g.add(scene);g.name=name;g.userData.asset=name;g.userData.size=box.getSize(new T.Vector3()).toArray();result.set(name,g);
 }catch(e){console.warn('Aset medan tidak tersedia:',name,e.message)}}));return result;
}
export function placeRijalTerrain(models,name,x,y,z,width,height,yaw=0){
 const proto=models.get(name);if(!proto)return null;
 const o=proto.clone(true),[sx,sy,sz]=proto.userData.size,scale=width/Math.max(sx,sz);
 o.scale.set(scale,height/sy,scale);o.rotation.y=yaw;o.position.set(x,y,z);return o;
}
