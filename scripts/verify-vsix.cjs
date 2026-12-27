'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),yauzl=require('yauzl');
const root=path.resolve(__dirname,'..'),pkg=require('../package.json'),output=path.join(root,'dist',pkg.name+'-'+pkg.version+'.vsix');
const sources=new Map(['package.json','src/graph.js','src/hierarchy.js','src/extension.js','media/railway.js','media/layout.js','media/railway.css','README.en.md'].map(s=>['extension/'+s,s]));
sources.set('extension/LICENSE.txt','LICENSE');sources.set('extension/readme.md','README.md');
const expected=new Set([...sources.keys(),'[Content_Types].xml','extension.vsixmanifest']);
async function verify(file=output){
 const entries=await new Promise((resolve,reject)=>yauzl.open(file,{lazyEntries:true,validateEntrySizes:true},(err,zip)=>{
  if(err)return reject(err);const entries=new Map();
  const stop=e=>{zip.close();reject(e)};zip.on('error',stop);zip.on('end',()=>resolve(entries));
  zip.on('entry',entry=>{
   if(!expected.has(entry.fileName)||entries.has(entry.fileName)||entry.uncompressedSize>2_000_000)return stop(Error('Unexpected VSIX entry '+entry.fileName));
   zip.openReadStream(entry,(err,s)=>{if(err)return stop(err);const parts=[];s.on('error',stop);s.on('data',x=>parts.push(x));s.on('end',()=>{entries.set(entry.fileName,Buffer.concat(parts));zip.readEntry()})});
  });zip.readEntry();
 }));
 assert.deepEqual([...entries.keys()].sort(),[...expected].sort());
 for(const [name,source] of sources)assert.ok(entries.get(name).equals(fs.readFileSync(path.join(root,source))),'Bytes differ: '+name);
 assert.deepEqual(pkg.dependencies,{});assert.match(entries.get('extension.vsixmanifest').toString(),/<Identity\b[^>]*\bId="drakon-2-railway"[^>]*\bPublisher="InExSu"/);
 const hash=createHash('sha256').update(fs.readFileSync(file)).digest('hex');console.log('Verified VSIX '+expected.size+' entries SHA256 '+hash);return {hash};
}
if(require.main===module)verify().catch(e=>{console.error(e);process.exitCode=1});module.exports={verify,output};
