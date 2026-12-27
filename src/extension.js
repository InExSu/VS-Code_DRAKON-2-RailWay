'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const {constants}=require('node:fs');
const MAX_ROOT_BYTES=4_000_000;
// Only the already-open root is read, never a path supplied by a diagram.
async function readOpenedRoot(doc){
 if(doc.uri.scheme!=='file'||!constants.O_NOFOLLOW||doc.isDirty)return doc.getText();
 const filename=doc.uri.fsPath;if(!/\.(?:dsl|drakon|drakon\.json)$/i.test(filename))throw new Error('Unsupported root file');
 const version=doc.version;
 const handle=await fs.open(filename,constants.O_RDONLY|constants.O_NOFOLLOW|(constants.O_NONBLOCK||0));
 try{
  const info=await handle.stat();if(!info.isFile()||info.size>MAX_ROOT_BYTES)throw new Error('Root file size limit');
  const bytes=Buffer.alloc(info.size+1);let count=0;
  while(count<bytes.length){const {bytesRead}=await handle.read(bytes,count,bytes.length-count,count);if(!bytesRead)break;count+=bytesRead;}
  if(doc.isDirty||doc.version!==version)return doc.getText();
  const after=await handle.stat();
  if(doc.isDirty||doc.version!==version)return doc.getText();
  if(count!==info.size||after.size!==info.size||after.mtimeMs!==info.mtimeMs||after.ctimeMs!==info.ctimeMs)throw new Error('Root file changed during read');
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,count));
 }finally{await handle.close();}
}
const {parse}=require('./graph');
const {bundle}=require('./hierarchy');
function activate(context){
 const vscode=require('vscode');
 context.subscriptions.push(vscode.window.registerCustomEditorProvider('inexsu.drakonRailway',{
  async resolveCustomTextEditor(doc,panel){
   const web=panel.webview;
   web.options={enableScripts:true,localResourceRoots:[vscode.Uri.joinPath(context.extensionUri,'media')]};
   const css=web.asWebviewUri(vscode.Uri.joinPath(context.extensionUri,'media','railway.css'));
   const script=web.asWebviewUri(vscode.Uri.joinPath(context.extensionUri,'media','railway.js'));
   const layoutScript=web.asWebviewUri(vscode.Uri.joinPath(context.extensionUri,'media','layout.js'));
   const nonce=require('node:crypto').randomBytes(24).toString('hex');
   web.html=html(web.cspSource,css,script,nonce,layoutScript);
   let revision=0;
   async function update(fromDisk=false){
    const now=++revision;
    try{const source=fromDisk?await readOpenedRoot(doc):doc.getText();
      if(now!==revision)return;
      const graph=parse(source,path.extname(doc.uri.path).toLowerCase());let hierarchy=null,bundleError='';
      if(doc.uri.scheme==='file')try{hierarchy=await bundle(doc.uri.fsPath,graph)}catch(e){bundleError=e.message}
      if(now===revision)void web.postMessage({type:'graph',revision:now,graph,hierarchy,bundleError});
    }catch(e){if(now===revision)void web.postMessage({type:'graph',revision:now,error:e.message});}
   }
   const change=vscode.workspace.onDidChangeTextDocument(e=>{if(e.document.uri.toString()===doc.uri.toString())return update()});
   const watcher=doc.uri.scheme==='file'?vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(path.dirname(doc.uri.fsPath),'*.{dsl,drakon,json}')):null;
   if(watcher){watcher.onDidChange(()=>update(true));watcher.onDidCreate(()=>update(true));watcher.onDidDelete(()=>update(true));}
   const messages=web.onDidReceiveMessage(m=>{if(m?.type==='ready')return update()});
   panel.onDidDispose(()=>{revision++;change.dispose();messages.dispose();watcher?.dispose()});
  }
 },{webviewOptions:{retainContextWhenHidden:true},supportsMultipleEditorsPerDocument:true}));
}
function html(csp,css,script,nonce,layoutScript){
 return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src '+csp+'; script-src \'nonce-'+nonce+'\';"><link rel="stylesheet" href="'+css+'"></head><body><header><div class="brand">🚉 DRAKON Railway <small>STRUCTURAL NETWORK</small></div><h1 id="title">Загрузка…</h1><div class="toolbar"><button id="back" hidden>← Родитель</button><button id="wrap" aria-pressed="false" disabled>Змейка</button><button id="optimize" aria-pressed="false" disabled>Оптимизировать</button><button id="fit">Вписать</button><button id="minus" aria-label="Уменьшить">−</button><button id="plus" aria-label="Увеличить">+</button><span id="zoom">100%</span></div></header><main><div id="map"><svg id="svg" aria-label="Карта железной дороги"><g id="world"></g></svg><div id="error" role="alert" hidden></div></div><aside><h2>Диспетчерская</h2><div id="summary"></div><div id="legend"><p><b>●</b> Станция — ветвь / состояние</p><p><b>◆</b> Условие / выбор</p><p><b>■</b> Остановка — действие</p><p><b>◎</b> Вставка / вызов</p><p><b>◉</b> Конечная станция</p></div><h3 id="selection">Выберите станцию или рельсы</h3><div id="details"></div><div id="calls"></div></aside></main><footer>Статическая карта связей · не симулятор · исходник не изменяется</footer><script nonce="'+nonce+'" src="'+layoutScript+'"></script><script nonce="'+nonce+'" src="'+script+'"></script></body></html>';
}
module.exports={activate,html};
