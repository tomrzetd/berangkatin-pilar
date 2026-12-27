// Shared WebGL2 wet road shading. High tier renders an actual reflected scene
// into a bounded render target; other tiers use PBR + analytical sky reflection.
import * as T from 'three';
export function wetRoad(renderer,scene,material,{resolution=384}={}){
 const target=new T.WebGLRenderTarget(resolution,resolution,{type:T.HalfFloatType,depthBuffer:true});
 const mirror=new T.PerspectiveCamera(),pv=new T.Matrix4(),look=new T.Vector3(),direction=new T.Vector3(),normal=new T.Vector3(0,1,0);
 const u={pWet:{value:0},pTime:{value:0},pMirror:{value:target.texture},pPV:{value:pv},pOK:{value:0},pHeight:{value:0}};
 material.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,u);
 shader.vertexShader='varying vec3 pWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\npWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
 shader.fragmentShader='varying vec3 pWorld; uniform float pWet,pTime,pOK,pHeight; uniform sampler2D pMirror; uniform mat4 pPV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 if(pWet>0.01){
  vec3 viewDir=normalize(cameraPosition-pWorld);
  float pools=smoothstep(.05,.7,.5+.28*sin(pWorld.x*.81+sin(pWorld.z*.42))+.22*sin(pWorld.z*.59+pWorld.x*.27));
  vec2 ripple=vec2(sin(pWorld.x*9.0+pTime*4.3),cos(pWorld.z*11.0-pTime*3.7))*.003;
  vec3 N=normalize(vec3(ripple.x*6.0,1.0,ripple.y*6.0));
  vec3 reflected=reflect(-viewDir,N);
  float fresnel=.055+.88*pow(1.0-clamp(dot(viewDir,N),0.0,1.0),3.2);
  vec3 sky=mix(vec3(.19,.25,.28),vec3(.49,.56,.62),smoothstep(0.0,.7,reflected.y));
  vec4 mp=pPV*vec4(pWorld.x,pHeight,pWorld.z,1.0);
  vec2 uv=mp.xy/max(mp.w,.001)*.5+.5+ripple;
  float ok=step(0.0,uv.x)*step(uv.x,1.0)*step(0.0,uv.y)*step(uv.y,1.0)*step(.001,mp.w)*pOK;
  ok*=1.0-smoothstep(.22,1.4,abs(pWorld.y-pHeight));
  vec3 reflection=mix(sky,texture2D(pMirror,clamp(uv,0.0,1.0)).rgb,ok);
  outgoingLight=mix(outgoingLight*.78,reflection,clamp(fresnel*pWet*(.19+.66*pools),0.0,.79));
 }
 #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=> 'pilar-wet-road-v1';
 let last=-1e9,amount=0;
 return {set(w){amount=w;u.pWet.value=w;u.pOK.value=0;material.roughness=w?.35:.94;material.metalness=w?.08:.02;},
 update(camera,now,planeY,high=false,skip=[]){u.pTime.value=now*.001;if(!amount||!high||camera.position.y<planeY+.4){u.pOK.value=0;return}if(now-last<100)return;last=now;
  mirror.copy(camera);camera.getWorldDirection(direction);look.copy(camera.position).add(direction);mirror.position.y=2*planeY-camera.position.y;look.y=2*planeY-look.y;mirror.up.set(0,-1,0);mirror.lookAt(look);mirror.updateMatrixWorld();pv.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);u.pHeight.value=planeY;
  const flags=skip.map(o=>o.visible),old=renderer.getRenderTarget(),clipping=renderer.clippingPlanes,shadow=renderer.shadowMap.autoUpdate;
  try{skip.forEach(o=>o.visible=false);renderer.clippingPlanes=[new T.Plane(normal,-planeY-.02)];renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);u.pOK.value=1}
  finally{renderer.setRenderTarget(old);renderer.clippingPlanes=clipping;renderer.shadowMap.autoUpdate=shadow;skip.forEach((o,i)=>o.visible=flags[i])}
 },dispose(){target.dispose()}};
}
export function rainField(scene,count=600){const arr=new Float32Array(count*6),positions=new Float32Array(count*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(arr,3));const lines=new T.LineSegments(g,new T.LineBasicMaterial({color:0xcbdfea,transparent:true,opacity:.28,depthWrite:false}));lines.frustumCulled=false;lines.visible=false;scene.add(lines);
 return {set(on){lines.visible=on},object:lines,update(p,dt){if(!lines.visible)return;for(let i=0;i<count;i++){let j=i*3,k=i*6;if(positions[j+1]<p.y-1||Math.abs(positions[j]-p.x)>18||Math.abs(positions[j+2]-p.z)>18){positions[j]=p.x+(Math.random()-.5)*30;positions[j+1]=p.y+Math.random()*16+2;positions[j+2]=p.z+(Math.random()-.5)*30;}positions[j+1]-=dt*19;arr[k]=positions[j];arr[k+1]=positions[j+1];arr[k+2]=positions[j+2];arr[k+3]=arr[k]-.12;arr[k+4]=arr[k+1]+.65;arr[k+5]=arr[k+2]+.05;}g.attributes.position.needsUpdate=true;}};
}
