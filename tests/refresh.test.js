'use strict';
// Host adapter regression through the actual provider's activation/refresh entrypoint.
// The clean buffer can lag behind an already-delivered filesystem event.
const test=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{constants}=require('node:fs');
const OLD='# Original\n  Prepare\n',NEW='# External edit\n  Prepare\n',DIRTY='# Unsaved edit\n  Prepare\n';
async function harness(){
 let provider,docChange,changed,created,deleted,ready,onDispose;
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'rail-refresh-')),file=path.join(dir,'root.dsl');await fs.writeFile(file,OLD);
 const uri={scheme:'file',path:file,fsPath:file,toString(){return 'file://'+file}};
 const doc={uri,version:1,isDirty:false,text:OLD,getText(){return this.text}};
 const posted=[];const disposable={dispose(){}};
 const vscode={RelativePattern:class{},Uri:{joinPath(){return 'local'}},window:{registerCustomEditorProvider(_id,p){provider=p;return disposable}},workspace:{
  onDidChangeTextDocument(fn){docChange=fn;return disposable},
  createFileSystemWatcher(){return {onDidChange(fn){changed=fn},onDidCreate(fn){created=fn},onDidDelete(fn){deleted=fn},dispose(){}}}
 }};
 const context={extensionUri:'local',subscriptions:[]},webview={asWebviewUri:v=>v,cspSource:"'self'",postMessage:async m=>{posted.push(m)},onDidReceiveMessage(fn){ready=fn;return disposable}};
 const panel={webview,onDidDispose(fn){onDispose=fn}};
 const orig=Module._load;Module._load=function(id,...args){if(id==='vscode')return vscode;return orig.call(this,id,...args)};
 try{require('../src/extension').activate(context)}finally{Module._load=orig}
 return {doc,posted,file,dir,async open(){await provider.resolveCustomTextEditor(doc,panel);await ready({type:'ready'})},async disk(s){await fs.writeFile(file+'.tmp',s);await fs.rename(file+'.tmp',file)},change(){return changed(uri)},create(){return created(uri)},delete(){return deleted(uri)},document(){return docChange({document:doc})},async dispose(){onDispose?.();await fs.rm(dir,{recursive:true,force:true})}};
}
const last=h=>h.posted.at(-1);
test('root watcher sees disk replacement even while clean TextDocument still has previous version',async(t)=>{
 if(!constants.O_NOFOLLOW)return t.skip('safe no-follow file reads unavailable');
 const h=await harness();await h.open();assert.equal(last(h).graph.title,'Original');
 await h.disk(NEW);await h.change();assert.equal(h.doc.version,1);assert.equal(last(h).graph.title,'External edit');assert.equal(h.doc.getText(),OLD);
 h.doc.text=NEW;h.doc.version=2;await h.document();assert.equal(last(h).graph.title,'External edit');await h.dispose();
});
test('dirty TextDocument is authoritative over the disk',async()=>{
 const h=await harness();await h.open();h.doc.isDirty=true;h.doc.text=DIRTY;h.doc.version=2;await h.disk(NEW);await h.change();assert.equal(last(h).graph.title,'Unsaved edit');await h.dispose();
});
test('edit during asynchronous root read cannot publish obsolete disk text',async t=>{
 if(!constants.O_NOFOLLOW)return t.skip('safe no-follow file reads unavailable');
 const h=await harness();await h.open();let release,entered;const wait=new Promise(r=>entered=r),gate=new Promise(r=>release=r),origOpen=fs.open;
 fs.open=async function(name,...args){if(name===h.file){entered();await gate;}return origOpen.call(this,name,...args)};
 try{await h.disk(NEW);const pending=h.change();await wait;h.doc.text=DIRTY;h.doc.version++;h.doc.isDirty=true;await h.document();release();await pending;
 assert.equal(last(h).graph.title,'Unsaved edit');assert.ok(!h.posted.some(x=>x.graph?.title==='External edit'));}
 finally{release();fs.open=origOpen;await h.dispose();}
});
test('clean root deletion and recreation show readable error then recover',async t=>{
 if(!constants.O_NOFOLLOW)return t.skip('safe no-follow file reads unavailable');
 const h=await harness();await h.open();await fs.unlink(h.file);await h.delete();assert.match(last(h).error,/ENOENT/);await h.disk(NEW);await h.create();assert.equal(last(h).graph.title,'External edit');await h.dispose();
});

test('root watcher does not follow a replaced leaf symlink or read an oversized root',async t=>{
 if(!constants.O_NOFOLLOW)return t.skip('safe no-follow file reads unavailable');
 const h=await harness();try{await h.open();const other=path.join(h.dir,'other.dsl');await fs.writeFile(other,NEW);await fs.unlink(h.file);await fs.symlink(other,h.file);await h.change();assert.match(last(h).error,/ELOOP/);assert.ok(!h.posted.some(x=>x.graph?.title==='External edit'));
 await fs.unlink(h.file);await h.disk(Buffer.alloc(4_000_001,65));await h.change();assert.match(last(h).error,/size limit/);}
 finally{await h.dispose();}
});
test('watcher rejects malformed UTF-8, but accepts UTF-8 BOM',async t=>{
 if(!constants.O_NOFOLLOW)return t.skip('safe no-follow file reads unavailable');
 const h=await harness();try{await h.open();await h.disk(Buffer.from([255]));await h.change();assert.ok(last(h).error);
 await h.disk('\uFEFF'+NEW);await h.change();assert.equal(last(h).graph.title,'External edit');}finally{await h.dispose();}
});
