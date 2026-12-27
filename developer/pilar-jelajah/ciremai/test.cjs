const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),THREE=require('three'),Blockly=require('blockly');
const src=fs.readFileSync('app.js','utf8'),prefix=src.slice(src.indexOf('const $=id'),src.indexOf('const assetData='));
const route=vm.runInNewContext(prefix+';({routeD,roadPoint,terrain,TOTAL})',{THREE,console,Math,Number,Infinity,document:{getElementById:()=>null}});
let prev=-1;for(let s=0;s<route.TOTAL;s+=1){let d=route.routeD(s),p=route.roadPoint(d);assert(d>=prev);prev=d;assert(Number.isFinite(p.x+p.y+p.z));assert(Math.abs(route.terrain(p.x,p.z)-p.y)<.06)}console.log('Road geometry',route.TOTAL.toFixed(1),'m PASS');
const definitions=src.slice(src.indexOf('Blockly.defineBlocksWithJsonArray('),src.indexOf('const blockTheme='));
const presets=src.slice(src.indexOf('const B=(type'),src.indexOf('function renderDriveLog'));
const logic=src.slice(src.indexOf('function valueOf('),src.indexOf('function startProgram('));
let state={s:32,elapsed:0};const sensorValue=v=>({DIST:state.elapsed>4?9:100,STOP:5,SPEED:40,STEER:3,LATERAL:-1.8,CURVE:45}[v]||0);
const context=vm.createContext({Blockly,state,sensorValue,distanceSensor:()=>sensorValue('DIST'),distanceAt:()=>Infinity,clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),Math,Number,Boolean,wildlifeNear:()=>state.elapsed>6&&state.elapsed<18});
vm.runInContext(definitions+presets+logic+';this.make=preset;this.exec=execute;',context);
const report={};for(const name of ['auto','avoid','aeb','curve','lane','wildlife']){
 const ws=new Blockly.Workspace();Blockly.serialization.workspaces.load(JSON.parse(JSON.stringify(context.make(name))),ws);const blocks=ws.getAllBlocks(false),root=ws.getTopBlocks(false).find(b=>b.type==='pilar_start');assert(root&&root.getNextBlock());assert.equal(ws.getTopBlocks(false).length,1);state.elapsed=0;
 const actual=[];const it=context.exec(root.getNextBlock());for(let i=0;i<12000;i++){const n=it.next();if(n.done)break;const op=n.value;actual.push(op);if(op.op==='wait')state.elapsed+=op.value}
 assert(actual.some(x=>x.op==='stop'));assert(actual.some(x=>x.op==='log'));
 if(name==='auto')assert(actual.some(x=>x.op==='auto'&&!x.avoid));
 if(name==='avoid')assert(actual.some(x=>x.op==='auto'&&x.avoid));
 if(name==='aeb')assert(actual.some(x=>x.op==='brake')&&actual.some(x=>x.op==='speed'));
 if(name==='curve')assert(actual.some(x=>x.op==='curve'&&x.on)&&actual.some(x=>x.op==='weather'&&x.value==='wet'));
 if(name==='wildlife')assert(actual.some(x=>x.op==='wildlifePolicy'&&x.on)&&actual.some(x=>x.op==='wildlifeSpawn')&&actual.some(x=>x.op==='log'&&x.label==='satwa · TTC'));
 if(name==='lane')assert(actual.some(x=>x.op==='lane'&&x.value==='R')&&actual.some(x=>x.op==='lane'&&x.value==='L'));
 report[name]={blocks:blocks.length,ops:actual.length};ws.dispose();
}
console.log('Blockly six real presets and interpreter PASS',report);
