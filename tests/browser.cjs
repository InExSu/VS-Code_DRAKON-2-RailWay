'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {parse}=require('../src/graph'),{bundle}=require('../src/hierarchy'),{html}=require('../src/extension');
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:800}}),origin='https://railway.invalid';
 const external=[],errors=[],logs=[];const root=path.join(__dirname,'..');
 try{
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')logs.push(m.text())});
  await page.addInitScript(()=>{window.hostMessages=[];window.acquireVsCodeApi=()=>({postMessage:m=>window.hostMessages.push(m)})});
  await page.route('**/*',async r=>{const url=r.request().url();if(url===origin+'/')return r.fulfill({contentType:'text/html',body:html("'self'",origin+'/railway.css',origin+'/railway.js','testnonce',origin+'/layout.js')});
   if([origin+'/railway.css',origin+'/railway.js',origin+'/layout.js'].includes(url))return r.fulfill({contentType:url.endsWith('.js')?'application/javascript':'text/css',body:await fs.readFile(path.join(root,'media',url.split('/').at(-1)))});
   external.push(url);await r.abort()});
  await page.goto(origin+'/');await page.waitForFunction(()=>window.hostMessages.some(m=>m.type==='ready'));
  const filename=path.join(__dirname,'fixtures','order.dsl'),source=await fs.readFile(filename,'utf8'),graph=parse(source,'.dsl'),hierarchy=await bundle(filename,graph);
  assert.ok(hierarchy);let revision=0;
  const send=d=>page.evaluate(d=>window.postMessage(d,'*'),{type:'graph',revision:++revision,...d});
  await send({graph,hierarchy});await page.waitForFunction(()=>document.querySelectorAll('.node').length===6);
  assert.equal(await page.locator('.edge').count(),5);assert.match(await page.locator('#title').textContent(),/order/);
  await page.getByRole('button',{name:'Змейка',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#svg').dataset.wrapped==='true');await page.getByRole('button',{name:'CHECKING',exact:true}).click();
  await page.getByRole('button',{name:'Открыть fulfillment →',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('order / fulfillment'));
  await page.getByRole('button',{name:'NEW',exact:true}).click();
  await page.getByRole('button',{name:'Открыть stock →',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('order / fulfillment / stock'));
  await page.locator('#back').click();await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('order / fulfillment')&&!document.querySelector('#title').textContent.includes('/ stock'));
  await page.getByRole('button',{name:'PAYMENT',exact:true}).click();await page.getByRole('button',{name:'Открыть payment →',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('/ payment'));
  await page.locator('#back').click();await page.locator('#back').click();assert.equal(await page.locator('#wrap').textContent(),'Выпрямить');await page.getByRole('button',{name:'Выпрямить',exact:true}).click();
  await page.getByRole('button',{name:/CHECKING → SHIP/}).press('Enter');assert.match(await page.locator('#details').textContent(),/Подготовка успешна/);
  const transform=await page.locator('#world').getAttribute('transform');await page.locator('#plus').click();assert.notEqual(await page.locator('#world').getAttribute('transform'),transform);
  await page.locator('#fit').click();assert.equal(await page.locator('#world').getAttribute('transform'),transform);
  await page.mouse.move(25,120);await page.mouse.down();await page.mouse.move(80,180);await page.mouse.up();assert.notEqual(await page.locator('#world').getAttribute('transform'),transform);
  const longFile=path.join(__dirname,'fixtures','long-route.dsl'),longSource=await fs.readFile(longFile,'utf8'),longGraph=parse(longSource,'.dsl');
  await send({graph:longGraph});await page.waitForFunction(n=>document.querySelectorAll('.node').length===n,longGraph.nodes.length);
  const snapshot=()=>page.locator('.edge').evaluateAll(es=>es.map(e=>({from:e.dataset.from,to:e.dataset.to,label:e.getAttribute('aria-label'),arrow:e.querySelector('.track').getAttribute('marker-end')})));
  const singleRail=async()=>{const metrics=await page.locator('.edge').evaluateAll(es=>es.map(e=>{const paths=[...e.querySelectorAll('path')],painted=paths.filter(p=>getComputedStyle(p).stroke!=='rgba(0, 0, 0, 0)'&&getComputedStyle(p).stroke!=='none');const hit=e.querySelector('.hit');return {paths:paths.length,painted:painted.length,track:painted[0]?.classList.contains('track'),hit:getComputedStyle(hit).strokeWidth,marker:painted[0]?.getAttribute('marker-end')};}));assert.ok(metrics.length>0);assert.ok(metrics.every(m=>m.paths===2&&m.painted===1&&m.track&&m.hit==='18px'&&m.marker===null),'one visible stroke and separate transparent hit area per real edge');};
  await singleRail();
  const edges=await snapshot();assert.ok(edges.every(e=>e.arrow===null),'no graphical arrowheads');const straight=await page.locator('.node').evaluateAll(ns=>ns.map(n=>[n.dataset.id,n.dataset.x,n.dataset.y]));
  await page.getByRole('button',{name:'Змейка',exact:true}).click();await page.waitForFunction(()=>+document.querySelector('#svg').dataset.bands>1);
  const bands=+(await page.locator('#svg').getAttribute('data-bands'));
  assert.deepEqual(await snapshot(),edges);await singleRail();assert.ok(await page.locator('.node').evaluateAll(ns=>ns.some(n=>+n.dataset.band>0)));
  // Actual first inter-band edge: mouse click its vertical rail, then read
  // original endpoint details. No forced click or fabricated connector.
  const cross=await page.evaluate(()=>{const nodes=new Map([...document.querySelectorAll('.node')].map(n=>[n.dataset.id,n]));const edge=[...document.querySelectorAll('.edge')].find(e=>+nodes.get(e.dataset.to).dataset.band>+nodes.get(e.dataset.from).dataset.band);const path=edge.querySelector('.hit');const p=path.getPointAtLength(path.getTotalLength()/2);const screen=p.matrixTransform(path.getScreenCTM());return {x:screen.x,y:screen.y,label:edge.getAttribute('aria-label')};});
  // At this fixture's first wrap the vertical rail is visible.
  await page.mouse.click(cross.x,cross.y);assert.match(await page.locator('#selection').textContent(),/Переход:/);assert.equal(await page.locator('.edge.selected .track').evaluate(e=>getComputedStyle(e).strokeWidth),'4px');
  await page.setViewportSize({width:620,height:800});await page.waitForFunction(n=>+document.querySelector('#svg').dataset.bands>n,bands);assert.deepEqual(await snapshot(),edges);
  await page.getByRole('button',{name:'Выпрямить',exact:true}).click();assert.deepEqual(await page.locator('.node').evaluateAll(ns=>ns.map(n=>[n.dataset.id,n.dataset.x,n.dataset.y])),straight);
  await page.getByRole('button',{name:'Змейка',exact:true}).click();await page.getByRole('button',{name:'Выпрямить',exact:true}).click();assert.deepEqual(await snapshot(),edges);
  await page.setViewportSize({width:1280,height:800});assert.equal(await fs.readFile(longFile,'utf8'),longSource);
  console.log('BROWSER OK snake wrap, real inter-row rail click, resize, repeated toggles and exact unchanged edges');
  // Two genuine guarded links can share endpoints. Keep both independently
  // keyboard-selectable rather than de-duplicating semantic transitions.
  const doubleGuard=parse('# Choice\n  ? Ready?\n    да:\n    нет:\n  Continue\n','.dsl');
  const pair=doubleGuard.edges.filter(e=>e.label==='да'||e.label==='нет');assert.equal(pair.length,2);assert.equal(pair[0].from,pair[1].from);assert.equal(pair[0].to,pair[1].to);
  await send({graph:doubleGuard});await page.waitForFunction(()=>document.querySelector('#title').textContent==='Choice');
  await singleRail();for(const e of pair){await page.getByRole('button',{name:e.from+' → '+e.to+' '+e.label,exact:true}).press('Enter');assert.match(await page.locator('#details').textContent(),new RegExp(e.label));}
  await page.getByRole('button',{name:'Змейка',exact:true}).click();await singleRail();assert.equal(await page.locator('.edge').count(),doubleGuard.edges.length);await page.getByRole('button',{name:'Выпрямить',exact:true}).click();
  console.log('BROWSER OK exactly one visible rail per edge, transparent hit/selection and independent parallel guard links in both modes');
  const optFile=path.join(__dirname,'fixtures','fulfillment.dsl'),optSource=await fs.readFile(optFile,'utf8'),optGraph=parse(optSource,'.dsl');
  await send({graph:optGraph});await page.waitForFunction(()=>document.querySelector('#title').textContent==='Управление подготовкой');
  const geometrySnapshot=()=>page.evaluate(()=>({nodes:[...document.querySelectorAll('.node')].map(n=>[n.dataset.id,n.dataset.x,n.dataset.y]),paths:[...document.querySelectorAll('.edge .track')].map(p=>p.getAttribute('d'))}));
  const oldGeo=await geometrySnapshot(),oldEdges=await snapshot();
  if(process.env.OPT_SCREENSHOT)await page.screenshot({path:process.env.OPT_SCREENSHOT+'-before.png'});
  await page.getByRole('button',{name:'Оптимизировать',exact:true}).click();
  assert.match(await page.locator('#summary').textContent(),/Пересечения: 2 → 0/);
  assert.notDeepEqual(await geometrySnapshot(),oldGeo);assert.deepEqual(await snapshot(),oldEdges);await singleRail();
  if(process.env.OPT_SCREENSHOT)await page.screenshot({path:process.env.OPT_SCREENSHOT+'-after.png'});
  await page.getByRole('button',{name:'Исходный вид',exact:true}).click();assert.deepEqual(await geometrySnapshot(),oldGeo);
  await page.getByRole('button',{name:'Змейка',exact:true}).click();const snakeGeo=await geometrySnapshot();
  await page.getByRole('button',{name:'Оптимизировать',exact:true}).click();
  await page.setViewportSize({width:620,height:800});await page.waitForFunction(()=>Number(document.querySelector('#svg').dataset.columns)<=2);
  assert.deepEqual(await snapshot(),oldEdges);
  await page.setViewportSize({width:1280,height:800});await page.waitForFunction(()=>Number(document.querySelector('#svg').dataset.columns)>2);
  await page.getByRole('button',{name:'Исходный вид',exact:true}).click();assert.deepEqual(await geometrySnapshot(),snakeGeo);
  await page.getByRole('button',{name:'Выпрямить',exact:true}).click();assert.deepEqual(await geometrySnapshot(),oldGeo);
  assert.equal(await fs.readFile(optFile,'utf8'),optSource);
  console.log('BROWSER OK optimization real fulfillment 2→0, exact restoration, snake resize, same routes and source');
  await send({error:'Bad reference'});await page.waitForFunction(()=>!document.querySelector('#error').hidden);assert.equal(await page.locator('.node').count(),0);
  const inert=parse('# Test\n  <script>window.bad=true</script>','.dsl');await send({graph:inert});await page.waitForFunction(()=>document.querySelector('#title').textContent==='Test');assert.equal(await page.evaluate(()=>window.bad),undefined);
  await page.setViewportSize({width:480,height:700});await page.locator('#fit').click();assert.ok(await page.locator('#fit').isVisible());assert.equal(await fs.readFile(filename,'utf8'),source);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);assert.deepEqual(logs,[]);
  console.log('BROWSER OK native state map, nested model calls, back, exact rail guard, zoom/pan, invalid/recovery, literal text, narrow viewport; 0 network, 0 errors, no writes');
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
