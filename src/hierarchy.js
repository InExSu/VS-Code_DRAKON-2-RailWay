'use strict';
const fs=require('node:fs/promises'),{constants}=require('node:fs'),path=require('node:path'),{parse}=require('./graph');
const NAME=/^[a-z_][a-z0-9_]*$/;
const safeName=x=>typeof x==='string'&&NAME.test(x);
async function bundle(filename,rootGraph){
 const dir=path.dirname(filename),ext=filename.endsWith('.dsl')?'.dsl':filename.endsWith('.drakon')?'.drakon':null;
 const rootName=ext?path.basename(filename,ext):'';
 if(!ext||!safeName(rootName)||rootGraph.profile!=='modes')return null;
 if(!constants.O_NOFOLLOW)return null;
 let used=0;
 async function read(name){
  const file=path.join(dir,name);if(path.dirname(file)!==dir)throw new Error('Invalid bundle path');
  // Never follow a sibling symbolic link, never read arbitrary manifest paths.
  const h=await fs.open(file,constants.O_RDONLY|constants.O_NOFOLLOW);
  try{const st=await h.stat();if(!st.isFile()||st.size>1_000_000||used+st.size>4_000_000)throw new Error('Bundle size limit');
   const buf=Buffer.alloc(st.size+1),{bytesRead}=await h.read(buf,0,buf.length,0);if(bytesRead!==st.size)throw new Error('Bundle changed during read');used+=bytesRead;return buf.subarray(0,bytesRead).toString('utf8');
  }finally{await h.close();}
 }
 let manifest;try{manifest=JSON.parse(await read('hierarchy.json'));}catch(e){if(e.code==='ENOENT')return null;throw e;}
 if(manifest.version!==1||!Array.isArray(manifest.machines)||manifest.machines.length>64||!manifest.machines.every(safeName)||new Set(manifest.machines).size!==manifest.machines.length||!manifest.machines.includes(manifest.root))throw new Error('Unsupported hierarchy manifest');
 if(!manifest.machines.includes(rootName))return null;
 const names=new Set(manifest.machines),machines=Object.create(null),active=new Set();
 async function visit(name,depth){
  if(depth>16||active.has(name))throw new Error('Hierarchy cycle or depth limit: '+name);
  if(machines[name])return;
  active.add(name);
  const graph=name===rootName?rootGraph:parse(await read(name+ext),ext);
  if(graph.profile!=='modes')throw new Error('Child is not a mode diagram: '+name);
  const model=JSON.parse(await read(name+'.model.json'));
  if(!graph.nodes.some(n=>n.id===model.initialMode)||(model.calls!==undefined&&(model.calls===null||typeof model.calls!=='object'||Array.isArray(model.calls))))throw new Error('Invalid model contract: '+name);
  graph.entry=[model.initialMode];
  const calls=Object.create(null);for(const label of new Set(graph.nodes.flatMap(n=>n.calls))){
   const child=model.calls&&Object.hasOwn(model.calls,label)&&model.calls[label]?.machine;
   if(!safeName(child)||!names.has(child))throw new Error('Unknown child call: '+label);
   calls[label]=child;await visit(child,depth+1);
  }
  graph.note='Initial mode from sibling model contract; calls are structural, not executed.';
  machines[name]={graph,calls};active.delete(name);
 }
 await visit(rootName,0);return {root:rootName,machines};
}
module.exports={bundle};
