// Local-fauna-inspired original educational models; not exact biological scans.
import * as T from 'three';
export const SPECIES=[{name:'Monyet ekor panjang',kind:'monkey'},{name:'Babi hutan',kind:'boar'},{name:'Lutung Jawa',kind:'lutung'}];
export function createAnimal(kind){
 const group=new T.Group(),body=new T.Group();group.add(body);const deer=kind==='deer',bird=kind==='bird',boar=kind==='boar';const brown=new T.MeshStandardMaterial({color:deer?0x805031:boar?0x504339:kind==='lutung'?0x333536:bird?0x65412b:0x75634b,roughness:.95}),dark=new T.MeshStandardMaterial({color:0x483f31,roughness:.95}),light=new T.MeshStandardMaterial({color:0xbca383,roughness:.9}),black=new T.MeshStandardMaterial({color:0x151710,roughness:.7});
 function oval(parent,m,x,y,z,sx,sy,sz){const a=new T.Mesh(new T.SphereGeometry(1,16,10),m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);a.castShadow=true;parent.add(a);return a}
 const h=boar?.47:deer?.66:bird?.25:.33,l=boar?.47:deer?.44:bird?.24:.27,legs=[];
 oval(body,brown,0,h,0,l*.44,l*.54,l);
 oval(body,brown,0,h+l*.34,l*.78,l*.3,l*.67,l*.36);
 oval(body,light,0,h+l*.9,l*.98,l*.25,l*.27,l*.36);
 oval(body,black,0,h+l*.89,l*1.30,l*.15,l*.13,l*.11);
 for(let side of [-1,1]){oval(body,black,side*l*.21,h+l*.99,l*1.09,.019,.019,.019);oval(body,brown,side*l*.20,h+l*1.19,l*.80,l*.13,l*.30,l*.1).rotation.z=side*-.35}
 for(let side of [-1,1])for(let end of bird?[0]:[-1,1]){const pivot=new T.Group();pivot.position.set(side*l*.26,h-l*.24,end*l*.58);body.add(pivot);oval(pivot,bird?light:dark,0,-(h-l*.24)*.45,0,l*.115,(h-l*.24)*.49,l*.12);oval(pivot,dark,0,-(h-l*.24)*.94,.025,l*.16,l*.11,l*.22);legs.push(pivot)}
 if(boar){oval(body,dark,0,h+.1,l*.94,.13,.14,.21);oval(body,light,0,h+.07,l*1.27,.11,.075,.045)}
 if(kind==='monkey'||kind==='lutung'){let tail=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,h,-l*.85),new T.Vector3(0,h*.90,-l*1.7),new T.Vector3(.12,h*1.3,-l*2.3),new T.Vector3(.24,h*1.65,-l*2.4)]),18,.024,6,false),brown);body.add(tail)}
 if(bird){oval(body,dark,0,h+.07,-l*.84,.10,.12,.29).rotation.x=-.4;oval(body,new T.MeshStandardMaterial({color:0x992d26}),0,h+l*1.22,l*.9,.035,.07,.09)}
 group.visible=false;return {root:group,animate(t,moving=true){legs.forEach((p,i)=>p.rotation.x=moving?Math.sin(t*9+i*Math.PI*.85)*.39:0);body.position.y=moving?Math.abs(Math.sin(t*9))*.015:0}};
}
