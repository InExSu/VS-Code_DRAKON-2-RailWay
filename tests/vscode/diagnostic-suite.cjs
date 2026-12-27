'use strict';
// Runs inside the actual VS Code extension-development host. Only the
// isolated workbench is accessed through Playwright's loopback CDP.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {setTimeout:sleep}=require('node:timers/promises');
const vscode=require('vscode');
const {fork}=require('node:child_process');
const viewType='inexsu.drakonRailway';
const extensionId='InExSu.drakon-2-railway';

async function until(predicate,label,timeout=18000){
  const deadline=Date.now()+timeout;
  let error;
  while(Date.now()<deadline){
    try{const r=await predicate();if(r)return r;}catch(e){error=e;}
    await sleep(100);
  }
  throw Error('Timeout: '+label+(error?' ('+error.message+')':''));
}
function driver(){
  const node=process.env.DRAKON_E2E_NODE;
  assert.ok(node,'host-independent Node test driver');
  const child=fork(path.join(__dirname,'driver.cjs'),[],{execPath:node,execArgv:[],stdio:['ignore','inherit','inherit','ipc']});
  let next=0;const pending=new Map();
  function rejectAll(error){for(const {reject,timer} of pending.values()){clearTimeout(timer);reject(error);}pending.clear();}
  child.on('error',rejectAll);
  child.on('exit',(code,signal)=>rejectAll(Error('Desktop driver exited: '+code+'/'+signal)));
  child.on('message',({id,result,error})=>{
    const p=pending.get(id);if(!p)return;
    pending.delete(id);clearTimeout(p.timer);
    if(error)p.reject(Error(error));else p.resolve(result);
  });
  function call(op,value){
    return new Promise((resolve,reject)=>{
      const id=++next;
      const timer=setTimeout(()=>{pending.delete(id);reject(Error('Desktop driver timeout: '+op));},35000);
      pending.set(id,{resolve,reject,timer});
      child.send({id,op,value},error=>{if(error){pending.delete(id);clearTimeout(timer);reject(error);}});
    });
  }
  return {call,dispose(){child.kill();}};
}
async function run(){
 const started=Date.now();const trace=(...args)=>console.log('REFRESH DIAG +'+(Date.now()-started)+'ms',...args);
 const work=process.env.DRAKON_E2E_WORKSPACE,ext=vscode.extensions.getExtension(extensionId);
 assert.ok(work&&ext);
 const fixture=path.join(ext.extensionPath,'tests/fixtures');
 await fs.cp(fixture,work,{recursive:true});
 const file=path.join(work,'order.dsl'),before=await fs.readFile(file,'utf8'),uri=vscode.Uri.file(file),ui=driver();
 const status=()=>{const doc=vscode.workspace.textDocuments.find(d=>d.uri.toString()===uri.toString());return doc?{version:doc.version,dirty:doc.isDirty,title:doc.getText().split('\n')[0]}:null;};
 const changes=vscode.workspace.onDidChangeTextDocument(e=>{if(e.document.uri.toString()===uri.toString())trace('suite document event',status());});
 const watcher=vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(work,'*.dsl'));
 for(const [event,fn] of [['changed','onDidChange'],['created','onDidCreate'],['deleted','onDidDelete']])watcher[fn](u=>{if(u.toString()===uri.toString())trace('suite watcher '+event,status());});
 try{
  await ui.call('connect',process.env.DRAKON_E2E_PORT);
  await vscode.commands.executeCommand('vscode.openWith',uri,viewType);
  await until(()=>vscode.window.tabGroups.activeTabGroup.activeTab?.input?.viewType===viewType,'custom editor');
  await until(()=>ext.isActive,'extension activated');
  await ui.call('find','order · Управление заказом');
  assert.equal(await ui.call('countNodes'),6);assert.equal(await ui.call('countEdges'),5);
  await ui.call('press','CHECKING');await ui.call('press','Открыть fulfillment →');await until(async()=>/order \/ fulfillment/.test(await ui.call('title')),'child view');
  await ui.call('press','NEW');await ui.call('press','Открыть stock →');await until(async()=>/\/ stock/.test(await ui.call('title')),'grandchild view');
  assert.equal(await fs.readFile(file,'utf8'),before);
  console.log('DESKTOP OK actual .dsl map, edges, nested child and grandchild, no writes');
  const changed=before.replace('# Управление заказом','# Обновлённый заказ'),tmp=file+'.tmp';
  trace('before rename',status(),await ui.call('title'));
  await fs.writeFile(tmp,changed);await fs.rename(tmp,file);
  assert.equal(await fs.readFile(file,'utf8'),changed);trace('after rename disk exact',status());
  try{await ui.call('find','order · Обновлённый заказ');assert.equal(await ui.call('countNodes'),6);}
  catch(error){trace('timeout state',status(),await ui.call('title'));throw error;}
  console.log('DESKTOP OK external atomic DSL refresh');
 }finally{changes.dispose();watcher.dispose();ui.dispose();}
}
module.exports={run};
