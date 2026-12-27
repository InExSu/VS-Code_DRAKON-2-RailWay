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
  await page.route('**/*',async r=>{const url=r.request().url();if(url===origin+'/')return r.fulfill({contentType:'text/html',body:html("'self'",origin+'/railway.css',origin+'/railway.js','testnonce')});
   if([origin+'/railway.css',origin+'/railway.js'].includes(url))return r.fulfill({contentType:url.endsWith('.js')?'application/javascript':'text/css',body:await fs.readFile(path.join(root,'media',url.split('/').at(-1)))});
   external.push(url);await r.abort()});
  await page.goto(origin+'/');await page.waitForFunction(()=>window.hostMessages.some(m=>m.type==='ready'));
  const filename=path.join(__dirname,'fixtures','order.dsl'),source=await fs.readFile(filename,'utf8'),graph=parse(source,'.dsl'),hierarchy=await bundle(filename,graph);
  assert.ok(hierarchy);let revision=0;
  const send=d=>page.evaluate(d=>window.postMessage(d,'*'),{type:'graph',revision:++revision,...d});
  await send({graph,hierarchy});await page.waitForFunction(()=>document.querySelectorAll('.node').length===6);
  assert.equal(await page.locator('.edge').count(),5);assert.match(await page.locator('#title').textContent(),/order/);
  await page.getByRole('button',{name:'CHECKING',exact:true}).click();
  await page.getByRole('button',{name:'Открыть fulfillment →',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('order / fulfillment'));
  await page.getByRole('button',{name:'NEW',exact:true}).click();
  await page.getByRole('button',{name:'Открыть stock →',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('order / fulfillment / stock'));
  await page.locator('#back').click();await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('order / fulfillment')&&!document.querySelector('#title').textContent.includes('/ stock'));
  await page.getByRole('button',{name:'PAYMENT',exact:true}).click();await page.getByRole('button',{name:'Открыть payment →',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#title').textContent.includes('/ payment'));
  await page.locator('#back').click();await page.locator('#back').click();
  await page.getByRole('button',{name:/CHECKING → SHIP/}).press('Enter');assert.match(await page.locator('#details').textContent(),/Подготовка успешна/);
  const transform=await page.locator('#world').getAttribute('transform');await page.locator('#plus').click();assert.notEqual(await page.locator('#world').getAttribute('transform'),transform);
  await page.locator('#fit').click();assert.equal(await page.locator('#world').getAttribute('transform'),transform);
  await page.mouse.move(25,120);await page.mouse.down();await page.mouse.move(80,180);await page.mouse.up();assert.notEqual(await page.locator('#world').getAttribute('transform'),transform);
  await send({error:'Bad reference'});await page.waitForFunction(()=>!document.querySelector('#error').hidden);assert.equal(await page.locator('.node').count(),0);
  const inert=parse('# Test\n  <script>window.bad=true</script>','.dsl');await send({graph:inert});await page.waitForFunction(()=>document.querySelector('#title').textContent==='Test');assert.equal(await page.evaluate(()=>window.bad),undefined);
  await page.setViewportSize({width:480,height:700});await page.locator('#fit').click();assert.ok(await page.locator('#fit').isVisible());assert.equal(await fs.readFile(filename,'utf8'),source);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);assert.deepEqual(logs,[]);
  console.log('BROWSER OK native state map, nested model calls, back, exact rail guard, zoom/pan, invalid/recovery, literal text, narrow viewport; 0 network, 0 errors, no writes');
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
