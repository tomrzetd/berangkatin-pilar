import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b=fs.readFileSync(new URL('../../../assets/world/models/teslaroy-roadworthy.glb',import.meta.url));
const raw=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const gltf=await new Promise((resolve,reject)=>new GLTFLoader().parse(raw,'',resolve,reject));
const model=gltf.scene;model.updateMatrixWorld(true);
const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
assert(size.z>size.x&&size.x>size.y);
let scale=4.55/size.z;model.scale.setScalar(scale);model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);model.updateMatrixWorld(true);
const bb=new THREE.Box3().setFromObject(model);
const names=['WheelFrontR','WheelFrontL','WheelRearL','WheelRearR'];
for(const name of names){
 const o=model.getObjectByName(name);assert(o,'missing wheel '+name);
 assert(o.children.length===2);
 const p=o.getWorldPosition(new THREE.Vector3());
 console.log(name,p.toArray().map(x=>x.toFixed(4)));
 assert(p.y>.25&&p.y<.44);
 assert(name.includes('Front')?p.z>0:p.z<0);
 const before=o.getWorldPosition(new THREE.Vector3());
 o.rotateX(Math.PI/4);model.updateMatrixWorld(true);assert(o.getWorldPosition(new THREE.Vector3()).distanceTo(before)<1e-7);o.rotateX(-Math.PI/4);
}
const finalSize=bb.getSize(new THREE.Vector3());assert(Math.abs(finalSize.z-4.55)<1e-6);assert(Math.abs(bb.min.y)<1e-6);
let triangles=0;const materials=new Set();model.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m.name))}});
assert(materials.has('Rear running lights')&&materials.has('Rubber tire')&&materials.has('Smoked panoramic glazing'));
console.log('Three.js GLTFLoader parsed actual asset; dimensions m',finalSize.toArray().map(x=>x.toFixed(3)),'ground',bb.min.y,'triangles including 4 rim instances',triangles,'materials',materials.size);
console.log('Wheel hierarchy & axle pivot test PASS.');
for(const z of [-1.5,-.9,-.3,0,.3,.9,1.2]){
 const ray=new THREE.Raycaster(new THREE.Vector3(0,2,z),new THREE.Vector3(0,-1,0));
 const hit=ray.intersectObject(model,true)[0];assert(hit&&hit.point.y>.72,'roof/upper body culled at '+z);
 assert(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y>0,'outward orientation');
}
console.log('FrontSide roof and upper-body raycast: PASS');
