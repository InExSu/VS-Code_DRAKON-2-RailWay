'use strict';
// The VS Code 1.85 extension host runs Node 18; Playwright requires Node 20+.
// Keep Playwright in a separate Node 24 test process. The extension host
// communicates only named test operations via child-process IPC, not network.
const {chromium}=require('playwright');
const {setTimeout:sleep}=require('node:timers/promises');
let browser,frame,page;

async function findFrame(title){
  const deadline=Date.now()+18000;
  while(Date.now()<deadline){
    for(const context of browser.contexts())for(const p of context.pages())for(const f of p.frames()){
      try{
        const toolbar=f.locator('#title');
        if(await toolbar.count()&&await toolbar.textContent()===title&&await f.locator('#svg').count()){
          frame=f;page=p;return true;
        }
      }catch{ /* workbench may replace an iframe during navigation */ }
    }
    await sleep(100);
  }
  throw Error('Timeout: real webview '+title);
}
async function execute(op,value){
  switch(op){
    case 'connect':
      if(!/^\d+$/.test(value))throw Error('Invalid loopback port');
      // Old Electron does not implement Browser.setDownloadBehavior. Our
      // existing workbench context needs no download, focus or media overrides.
      browser=await chromium.connectOverCDP('http://127.0.0.1:'+value,{timeout:30000,noDefaults:true});
      return process.versions.node;
    case 'find':return findFrame(value);
    case 'countNodes':return frame.locator('.node').count();
    case 'countEdges':return frame.locator('.edge').count();
    case 'wrapBands':return Number(await frame.locator('#svg').getAttribute('data-bands'));
    case 'edgePairs':return frame.locator('.edge').evaluateAll(es=>es.map(e=>[e.dataset.from,e.dataset.to,e.getAttribute('aria-label'),e.querySelector('.track').getAttribute('marker-end')]));
    case 'positions':return frame.locator('.node').evaluateAll(ns=>ns.map(n=>[n.dataset.id,n.dataset.x,n.dataset.y]));
    case 'singleRail':return frame.locator('.edge').evaluateAll(es=>es.length>0&&es.every(e=>e.querySelectorAll('path').length===2&&e.querySelectorAll('.track').length===1&&getComputedStyle(e.querySelector('.hit')).stroke==='rgba(0, 0, 0, 0)'&&getComputedStyle(e.querySelector('.hit')).strokeWidth==='18px'&&!e.querySelector('.track').hasAttribute('marker-end')));
    case 'summary':return frame.locator('#summary').textContent();
    case 'paths':return frame.locator('.edge .track').evaluateAll(es=>es.map(e=>e.getAttribute('d')));
    case 'wrapped':return frame.locator('#wrap').getAttribute('aria-pressed');
    case 'press':await frame.getByRole('button',{name:value,exact:true}).press('Enter');return true;
    case 'title':return frame.locator('#title').textContent();
    default:throw Error('Unexpected operation '+op);
  }
}
process.on('message',async({id,op,value})=>{
 try{process.send({id,result:await execute(op,value)})}catch(e){process.send({id,error:e.message})}
});
