// Shared WebGL2 wet road shading. High tier renders an actual reflected scene
// into a bounded render target; other tiers use PBR + analytical sky reflection.
import * as T from 'three';
export function wetRoad(renderer,scene,material,{resolution=384}={}){
 const target=new T.WebGLRenderTarget(resolution,resolution,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const mirror=new T.PerspectiveCamera(),pv=new T.Matrix4(),look=new T.Vector3(),direction=new T.Vector3(),normal=new T.Vector3(0,1,0);
 const u={pWet:{value:0},pTime:{value:0},pMirror:{value:target.texture},pPV:{value:pv},pOK:{value:0},pHeight:{value:0},pTexel:{value:new T.Vector2(1/resolution,1/resolution)}};
 material.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,u);
 shader.vertexShader='varying vec3 pWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\npWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
 shader.fragmentShader='varying vec3 pWorld; uniform float pWet,pTime,pOK,pHeight; uniform sampler2D pMirror; uniform mat4 pPV; uniform vec2 pTexel;\nfloat pHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat pNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(pHash(i),pHash(i+vec2(1.,0.)),f.x),mix(pHash(i+vec2(0.,1.)),pHash(i+1.),f.x),f.y);}\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 if(pWet>0.01){
  vec3 viewDir=normalize(cameraPosition-pWorld);
  // Two independent scales break up reflections across dry aggregate,
  // damp asphalt and shallow water. Schlick Fresnel conserves grazing energy.
  float broad=pNoise(pWorld.xz*.34)*.72+pNoise(pWorld.xz*.91+17.0)*.28;
  float fine=pNoise(pWorld.xz*2.4+11.0);
  float pools=smoothstep(.20,.74,broad+.10*fine);
  vec2 freq=pWorld.xz*4.3;
  float aa=1.0-smoothstep(.025,.19,max(length(dFdx(pWorld.xz)),length(dFdy(pWorld.xz))));
  vec2 wave=(vec2(pNoise(freq+vec2(pTime*1.9,-pTime*1.2)),pNoise(freq.yx+vec2(53.0,-pTime*1.4)))*2.0-1.0)*aa;
  vec2 ripple=wave*(.0012+.0015*pools);
  vec3 N=normalize(vec3(wave.x*.018,1.0,wave.y*.018));
  vec3 reflected=reflect(-viewDir,N);
  float fresnel=.027+.973*pow(1.0-clamp(dot(viewDir,N),0.0,1.0),5.0);
  vec3 sky=mix(vec3(.13,.18,.21),vec3(.50,.59,.67),smoothstep(0.0,.75,reflected.y));
  vec4 mp=pPV*vec4(pWorld.x,pHeight,pWorld.z,1.0);
  vec2 uv=mp.xy/max(mp.w,.001)*.5+.5+ripple;
  vec2 edge=min(uv,1.0-uv);
  float ok=smoothstep(.005,.065,min(edge.x,edge.y))*step(.001,mp.w)*pOK;
  ok*=1.0-smoothstep(.16,1.15,abs(pWorld.y-pHeight));
  vec2 blur=pTexel*(2.0+4.0*(1.0-pools));
  vec3 local=texture2D(pMirror,clamp(uv,0.0,1.0)).rgb*.40;
  local+=.15*(texture2D(pMirror,clamp(uv+blur*vec2(1.,0.),0.0,1.0)).rgb+
  texture2D(pMirror,clamp(uv-blur*vec2(1.,0.),0.0,1.0)).rgb+
  texture2D(pMirror,clamp(uv+blur*vec2(0.,1.),0.0,1.0)).rgb+
  texture2D(pMirror,clamp(uv-blur*vec2(0.,1.),0.0,1.0)).rgb);
  vec3 reflection=mix(sky,local,ok);
  float wetness=clamp(pWet*(.31+.69*pools),0.0,1.0);
  outgoingLight=mix(outgoingLight*(1.0-.25*wetness),reflection,clamp(fresnel*wetness,0.0,.82));
 }
 #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=> 'pilar-wet-road-v3';
 let last=-1e9,amount=0;
 return {set(w){amount=w;u.pWet.value=w;u.pOK.value=0;material.roughness=w?.35:.94;material.metalness=w?.08:.02;},
 update(camera,now,planeY,high=false,skip=[]){u.pTime.value=now*.001;if(!amount||!high||camera.position.y<planeY+.4){u.pOK.value=0;return}if(now-last<180)return;last=now;
  const aspect=Math.max(.35,Math.min(2.4,camera.aspect||1)),w=aspect>=1?resolution:Math.round(resolution*aspect),h=aspect>=1?Math.round(resolution/aspect):resolution;if(target.width!==w||target.height!==h){target.setSize(w,h);u.pTexel.value.set(1/w,1/h)}
  mirror.copy(camera);camera.getWorldDirection(direction);look.copy(camera.position).add(direction);mirror.position.y=2*planeY-camera.position.y;look.y=2*planeY-look.y;mirror.up.set(0,-1,0);mirror.lookAt(look);mirror.updateMatrixWorld();pv.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);u.pHeight.value=planeY;
  const flags=skip.map(o=>o.visible),old=renderer.getRenderTarget(),clipping=renderer.clippingPlanes,shadow=renderer.shadowMap.autoUpdate,shadowNeeds=renderer.shadowMap.needsUpdate;
  try{skip.forEach(o=>o.visible=false);renderer.clippingPlanes=[new T.Plane(normal,-planeY-.02)];renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);u.pOK.value=1}
  finally{renderer.setRenderTarget(old);renderer.clippingPlanes=clipping;renderer.shadowMap.autoUpdate=shadow;renderer.shadowMap.needsUpdate=shadowNeeds;skip.forEach((o,i)=>o.visible=flags[i])}
 },dispose(){target.dispose()}};
}
export function rainField(scene,count=600){const arr=new Float32Array(count*6),positions=new Float32Array(count*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(arr,3));const lines=new T.LineSegments(g,new T.LineBasicMaterial({color:0xcbdfea,transparent:true,opacity:.28,depthWrite:false}));lines.frustumCulled=false;lines.visible=false;scene.add(lines);
 return {set(on){lines.visible=on},object:lines,update(p,dt){if(!lines.visible)return;for(let i=0;i<count;i++){let j=i*3,k=i*6;if(positions[j+1]<p.y-1||Math.abs(positions[j]-p.x)>18||Math.abs(positions[j+2]-p.z)>18){positions[j]=p.x+(Math.random()-.5)*30;positions[j+1]=p.y+Math.random()*16+2;positions[j+2]=p.z+(Math.random()-.5)*30;}positions[j+1]-=dt*19;arr[k]=positions[j];arr[k+1]=positions[j+1];arr[k+2]=positions[j+2];arr[k+3]=arr[k]-.12;arr[k+4]=arr[k+1]+.65;arr[k+5]=arr[k+2]+.05;}g.attributes.position.needsUpdate=true;}};
}

// A double-buffered local reflection probe. Capture only one face per interval
// and publish a complete cube at once (no half-painted reflections). Static
// HDRI is the fallback when disabled, on mobile, or on unsupported hardware.
export function localReflectionProbe(renderer,scene,materials,subject,{resolution=128}={}){
 const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
 const targets=[0,1].map(()=>new T.WebGLCubeRenderTarget(resolution,{type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true}));
 const cameras=targets.map(t=>{const c=new T.CubeCamera(.6,180,t);c.coordinateSystem=renderer.coordinateSystem;c.updateCoordinateSystem();return c});
 let front=-1,back=0,face=0,capturing=false,lastFace=-Infinity,lastComplete=-Infinity,lastPos=new T.Vector3(1e6,0,0),origin=new T.Vector3(),active=false;
 const base=materials.map(m=>({material:m,envMap:m.envMap,intensity:m.envMapIntensity}));
 function restore(){for(const m of base){if(m.material.envMap!==m.envMap){m.material.envMap=m.envMap;m.material.needsUpdate=true}m.material.envMapIntensity=m.intensity}}
 return {
  get ready(){return front>=0},get faces(){return face},get captures(){return lastComplete===-Infinity?0:1},
  update(now,position,enabled,skip=[]){
   if(!enabled||!materials.length){if(active){restore();active=false;}capturing=false;face=0;lastPos.set(1e6,0,0);return}
   if(!active){active=true;front=-1;lastComplete=-Infinity}
   if(!capturing){if(now-lastComplete<1800||position.distanceToSquared(lastPos)<64&&now-lastComplete<9000)return;origin.copy(position);origin.y+=1.05;capturing=true;face=0;back=front===0?1:0;const c=cameras[back];c.position.copy(origin);c.updateMatrixWorld(true);}
   if(now-lastFace<135)return;lastFace=now;
   const target=targets[back],camera=cameras[back],objects=[subject,...skip].filter(Boolean),flags=objects.map(o=>o.visible);
   const old=renderer.getRenderTarget(),oldFace=renderer.getActiveCubeFace(),oldLevel=renderer.getActiveMipmapLevel(),auto=renderer.shadowMap.autoUpdate,shadowNeeds=renderer.shadowMap.needsUpdate;
   try{
    objects.forEach(o=>o.visible=false);renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
    target.texture.generateMipmaps=face===5;renderer.setRenderTarget(target,face,0);renderer.clear();renderer.render(scene,camera.children[face]);
   }finally{renderer.setRenderTarget(old,oldFace,oldLevel);renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=shadowNeeds;objects.forEach((o,i)=>o.visible=flags[i])}
   if(++face===6){target.texture.needsPMREMUpdate=true;front=back;for(const m of base){const changed= !m.material.envMap||m.material.envMap.mapping!==target.texture.mapping;m.material.envMap=target.texture;m.material.envMapIntensity=m.intensity;if(changed)m.material.needsUpdate=true}lastPos.copy(position);lastComplete=now;capturing=false;face=0}
  },
  dispose(){restore();for(const t of targets)t.dispose()}
 };
}
