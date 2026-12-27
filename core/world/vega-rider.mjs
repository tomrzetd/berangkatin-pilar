// Original rider rig for PILAR's Vega. All geometry & lightning graphics are
// generated locally; no character download, face scan or commercial game asset.
import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const material=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const mesh=(parent,g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o};
const oval=(parent,m,x,y,z,sx,sy,sz)=>{const o=mesh(parent,new T.SphereGeometry(1,24,16),m,x,y,z);o.scale.set(sx,sy,sz);return o};
function clothTexture(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#8a8c92';x.fillRect(0,0,128,128);for(let i=0;i<128;i+=2){x.fillStyle=i%4===0?'#a0a2a8':'#7a7b82';x.fillRect(i,0,1,128);x.fillRect(0,i,128,1)}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5,5);return t}
function helmetMap(){const c=document.createElement('canvas');c.width=1024;c.height=512;let x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#10254f');g.addColorStop(.28,'#174da8');g.addColorStop(.63,'#0a3787');g.addColorStop(1,'#0d1634');x.fillStyle=g;x.fillRect(0,0,1024,512);
 const bolts=[[100,90,1],[365,120,-1],[620,87,1],[910,112,-1]];
 for(const [px,py,dir] of bolts){x.save();x.translate(px,py);x.scale(dir,1);const p=[[0,0],[85,80],[40,101],[122,186],[64,189],[155,277],[18,196],[66,181],[-14,119],[36,95],[-35,30]];x.beginPath();p.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.closePath();x.lineJoin='round';x.strokeStyle='#0b1d4e';x.lineWidth=17;x.stroke();x.strokeStyle='#37bbff';x.lineWidth=10;x.stroke();const f=x.createLinearGradient(0,0,100,270);f.addColorStop(0,'#75c9ff');f.addColorStop(.45,'#f7fcff');f.addColorStop(1,'#a4b8ff');x.fillStyle=f;x.fill();x.restore()}
 x.fillStyle='#0d1b36';x.fillRect(0,452,1024,60);x.fillStyle='#81c3ff';x.fillRect(0,450,1024,3);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
// Smooth tapered clothes, not exposed geometric robot joints. Upper/lower
// limbs are separate deformable segment meshes with rounded cuffs.
function segment(parent,m,r0,r1){const g=new T.CylinderGeometry(r1,r0,1,20,5);const a=g.attributes.position;for(let i=0;i<a.count;i++){const y=a.getY(i),f=1+.045*Math.cos(y*17)+.022*Math.cos(a.getX(i)*60+y*30);a.setX(i,a.getX(i)*f);a.setZ(i,a.getZ(i)*f)}g.computeVertexNormals();const o=mesh(parent,g,m);return {o,pose(a,b){const d=b.clone().sub(a);o.position.copy(a).add(b).multiplyScalar(.5);o.scale.y=d.length();o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())}}}
function torsoGeometry(){const rings=[[0,.112,.095,-.03],[.045,.145,.10,-.018],[.13,.15,.104,0],[.23,.174,.109,.025],[.32,.205,.103,.042],[.38,.181,.088,.045],[.41,.10,.065,.06],[.435,.075,.061,.062]],n=40,p=[],uv=[],idx=[];
 for(let j=0;j<rings.length;j++){const [y,w,d,z]=rings[j];for(let i=0;i<=n;i++){const a=i*2*Math.PI/n;const fold=1+.023*Math.cos(a*7+j*1.5)+.016*Math.sin(a*11-j*1.2);p.push(Math.cos(a)*w*fold,y,z+Math.sin(a)*d*fold);uv.push(i/n,j/(rings.length-1));if(j&&i){let a0=(j-1)*(n+1)+i-1,b=a0+n+1;idx.push(a0,b,a0+1,a0+1,b,b+1)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g
}
function helmet(parent){const h=new T.Group();parent.add(h);h.name='Full-face racing · blue lightning';const shell=new T.MeshPhysicalMaterial({map:helmetMap(),color:0xffffff,metalness:.28,roughness:.27,clearcoat:1,clearcoatRoughness:.14,side:T.DoubleSide});const rim=material(0x111925,.55);const shield=new T.MeshPhysicalMaterial({color:0x152c42,roughness:.15,metalness:.46,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:1.25,side:T.DoubleSide});
 const dome=oval(h,shell,0,.035,0,.144,.172,.16);dome.rotation.x=.05;
 // Full-face chin shell protrudes forwards below the dark panoramic visor.
 oval(h,shell,0,-.081,.08,.13,.079,.125);
 oval(h,rim,0,-.126,.024,.124,.035,.12);
 const p=[],idx=[],uv=[];const rows=14,cols=32;
 for(let j=0;j<=rows;j++){let v=j/rows,phi=(v-.5)*.60;for(let i=0;i<=cols;i++){let a=(i/cols-.5)*2.32,cut=Math.pow(Math.abs(a)/1.16,3)*.036;const yy=.045+Math.sin(phi)*.16-cut;p.push(Math.sin(a)*.151*Math.cos(phi),yy,Math.cos(a)*.178*Math.cos(phi)+.007);uv.push(i/cols,v);if(j&&i){let k=(j-1)*(cols+1)+i-1,l=k+cols+1;idx.push(k,k+1,l,l,k+1,l+1)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();mesh(h,g,shield);
 for(const side of [-1,1]){const o=mesh(h,new T.CylinderGeometry(.024,.024,.009,20),rim,side*.145,.038,.045);o.rotation.z=Math.PI/2}
 oval(h,rim,0,-.085,.201,.075,.017,.006);oval(h,rim,0,.177,.01,.078,.012,.082);
 return h
}
export function makeRider(body,grips){
 const root=new T.Group();root.name='PILAR Vega rider · adult male · helmeted';body.add(root);
 const fabric=clothTexture(),jacket=new T.MeshStandardMaterial({color:0x363c45,bumpMap:fabric,bumpScale:.0022,roughness:.92,side:T.DoubleSide}),seam=material(0x171b21,.95),denim=new T.MeshStandardMaterial({color:0x243b56,bumpMap:fabric,bumpScale:.0018,roughness:.95}),boot=material(0x242729,.8),glove=material(0x171a20,.8),collar=material(0x171b21,.85);
 oval(root,denim,0,.855,-.262,.16,.122,.151);
 const chest=new T.Group();chest.position.set(0,.895,-.24);chest.rotation.x=.32;root.add(chest);
 mesh(chest,torsoGeometry(),jacket);oval(chest,collar,0,.411,.057,.088,.045,.072);
 // Narrow back seams, shoulders and fabric yoke.
 for(const side of [-1,1]){const curve=new T.CatmullRomCurve3([V(side*.105,.04,-.085),V(side*.115,.18,-.102),V(side*.15,.29,-.065),V(side*.18,.31,-.026)]);mesh(chest,new T.TubeGeometry(curve,20,.0032,5,false),seam)}
 const yoke=new T.CatmullRomCurve3([V(-.18,.30,-.049),V(-.10,.325,-.084),V(0,.329,-.098),V(.10,.325,-.084),V(.18,.30,-.049)]);mesh(chest,new T.TubeGeometry(yoke,24,.004,5,false),seam);
 const neck=oval(root,collar,0,1.306,-.035,.067,.082,.066),head=helmet(root);head.position.set(0,1.461,.023);
 const arms=[],tmp=V(0,0,0);
 for(const side of [-1,1]){
  const hip=V(side*.102,.845,-.225),knee=V(side*.208,.595,.16),ankle=V(side*.218,.412,-.025);
  const thigh=segment(root,denim,.088,.065),calf=segment(root,denim,.066,.044);thigh.pose(hip,knee);calf.pose(knee,ankle);oval(root,denim,knee.x,knee.y,knee.z,.068,.071,.071);
  const shoe=oval(root,boot,ankle.x,.387,.029,.063,.056,.123);shoe.rotation.x=-.06;
  oval(root,material(0x101417,.88),ankle.x,.356,.032,.064,.018,.124);
  const shoulder=oval(root,jacket,side*.18,1.23,-.057,.082,.085,.079);
  const upper=segment(root,jacket,.071,.058),fore=segment(root,jacket,.057,.042),elbow=oval(root,jacket,side*.25,1.055,.16,.062,.062,.062),hand=oval(root,glove,side*.28,1.01,.45,.042,.039,.064);
  arms.push({side,upper,fore,elbow,hand});
 }
 return {root,animate(s){root.updateWorldMatrix(true,true);const inv=new T.Matrix4().copy(root.matrixWorld).invert();for(let i=0;i<arms.length;i++){let a=arms[i],side=a.side;const w=grips[i].getWorldPosition(tmp).clone().applyMatrix4(inv),shoulder=V(side*.181,1.23,-.055),elbow=V(side*.265,1.105,.13).lerp(w,.20);a.upper.pose(shoulder,elbow);a.fore.pose(elbow,w);a.elbow.position.copy(elbow);a.hand.position.copy(w);a.hand.rotation.y=-s.steer;};head.rotation.y=-s.steer*.45;head.rotation.x=.04+Math.max(-.1,Math.min(.09,-s.a*.013));}};
}
