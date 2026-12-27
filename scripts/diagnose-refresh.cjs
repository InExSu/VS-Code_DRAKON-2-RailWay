'use strict';
const fs=require('node:fs'),path=require('node:path');
for(const dir of process.argv.slice(2)){
 const file=path.join(dir,'src/extension.js');let s=fs.readFileSync(file,'utf8');
 const edits=[
  ["async function update(){","const trace=(tag,reason)=>console.log('REFRESH HOST',tag,reason,'v='+doc.version,'dirty='+doc.isDirty,doc.getText().split('\\n')[0]);\n   async function update(reason){trace('update',reason);"],
  ["if(now===revision)void web.postMessage({type:'graph',revision:now,graph,hierarchy,bundleError});","if(now===revision){trace('post '+graph.title,reason);void web.postMessage({type:'graph',revision:now,graph,hierarchy,bundleError});}else trace('discard stale '+now,reason);"],
  ["if(e.document.uri.toString()===doc.uri.toString())update()","if(e.document.uri.toString()===doc.uri.toString())update('document')"],
  ["watcher.onDidChange(update);watcher.onDidCreate(update);watcher.onDidDelete(update);","watcher.onDidChange(u=>update('watch change '+path.basename(u.fsPath)));watcher.onDidCreate(u=>update('watch create '+path.basename(u.fsPath)));watcher.onDidDelete(u=>update('watch delete '+path.basename(u.fsPath)));"],
  ["if(m?.type==='ready')update()","if(m?.type==='ready')update('ready')"]
 ];
 for(const [a,b] of edits){if(!s.includes(a))throw Error('Diagnostic source mismatch '+a);s=s.replace(a,b);}
 fs.writeFileSync(file,s);
}
