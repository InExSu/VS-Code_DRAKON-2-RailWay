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
 const work=process.env.DRAKON_E2E_WORKSPACE,ext=vscode.extensions.getExtension(extensionId);
 assert.ok(work&&ext);
 const fixture=path.join(ext.extensionPath,'tests/fixtures');
 await fs.cp(fixture,work,{recursive:true});
 const file=path.join(work,'order.dsl'),before=await fs.readFile(file,'utf8'),uri=vscode.Uri.file(file),ui=driver();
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
  const changed=before.replace('# Управление заказом','# Обновлённый заказ'),tmp=file+'.tmp';await fs.writeFile(tmp,changed);await fs.rename(tmp,file);
  await ui.call('find','order · Обновлённый заказ');assert.equal(await ui.call('countNodes'),6);
  console.log('DESKTOP OK external atomic DSL refresh');
  const native=vscode.Uri.file(path.join(work,'order.drakon'));await vscode.commands.executeCommand('vscode.openWith',native,viewType);
  await ui.call('find','order · Управление заказом');assert.equal(await ui.call('countEdges'),5);
  console.log('DESKTOP OK native diagram uses same railway routes');
  const long=path.join(work,'long-route.dsl'),longSource=await fs.readFile(long,'utf8');await vscode.commands.executeCommand('vscode.openWith',vscode.Uri.file(long),viewType);await ui.call('find','Обработка партии заказов');
  const pairs=await ui.call('edgePairs'),positions=await ui.call('positions');assert.ok(pairs.length>30);assert.equal(await ui.call('singleRail'),true);
  await ui.call('press','Змейка');await until(async()=>await ui.call('wrapBands')>1,'wrapped real DSL in desktop');assert.equal(await ui.call('wrapped'),'true');assert.equal(await ui.call('singleRail'),true);assert.deepEqual(await ui.call('edgePairs'),pairs);
  await ui.call('press','Выпрямить');await until(async()=>await ui.call('wrapBands')===1,'straight layout');assert.deepEqual(await ui.call('positions'),positions);
  await ui.call('press','Змейка');await until(async()=>await ui.call('wrapBands')>1,'repeat wrap');await ui.call('press','Выпрямить');await until(async()=>await ui.call('wrapBands')===1,'repeat straighten');assert.deepEqual(await ui.call('edgePairs'),pairs);assert.equal(await fs.readFile(long,'utf8'),longSource);
  console.log('DESKTOP OK long DSL single visible rail, snake, two toggles, no writes');
  const opt=path.join(work,'fulfillment.dsl'),optSource=await fs.readFile(opt,'utf8');
  await vscode.commands.executeCommand('vscode.openWith',vscode.Uri.file(opt),viewType);await ui.call('find','fulfillment · Управление подготовкой');
  const optPairs=await ui.call('edgePairs'),optPositions=await ui.call('positions'),optPaths=await ui.call('paths');
  await ui.call('press','Оптимизировать');await until(async()=>/Пересечения: 2 → 0/.test(await ui.call('summary')),'geometric improvement');
  assert.deepEqual(await ui.call('edgePairs'),optPairs);assert.notDeepEqual(await ui.call('positions'),optPositions);
  await ui.call('press','Исходный вид');assert.deepEqual(await ui.call('positions'),optPositions);assert.deepEqual(await ui.call('paths'),optPaths);
  assert.equal(await fs.readFile(opt,'utf8'),optSource);
  console.log('DESKTOP OK real fulfillment optimization and exact restoration, no writes');
 }finally{ui.dispose();}
}
module.exports={run};
