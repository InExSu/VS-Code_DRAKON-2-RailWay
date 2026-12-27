'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parse}=require('../src/graph'),{layout,route,W,H}=require('../media/layout');
const graph=name=>parse(fs.readFileSync(path.join(__dirname,'fixtures',name+'.dsl'),'utf8'),'.dsl');
test('long fixture fills downward at actual width, alternating direction and preserving every ID',()=>{
 const g=graph('long-route');assert.ok(g.nodes.length>30);const original=JSON.stringify(g);
 const straight=layout(g,970,false),wide=layout(g,970,true),narrow=layout(g,480,true);
 assert.equal(straight.bands,1);assert.ok(wide.bands>1);assert.ok(narrow.bands>wide.bands);assert.ok(wide.extent.w<=970);assert.ok(narrow.extent.w<=480);
 assert.equal(wide.positions.size,g.nodes.length);assert.equal(narrow.positions.size,g.nodes.length);assert.equal(JSON.stringify(g),original);
 for(const l of [wide,narrow]){
  const nodes=[...l.positions.values()].sort((a,b)=>a.rank-b.rank);
  for(let i=1;i<nodes.length;i++){const a=nodes[i-1],b=nodes[i];if(a.band===b.band)assert.equal(Math.sign(b.x-a.x),a.dir);else {assert.ok(b.y>a.y);assert.equal(b.dir,-a.dir);assert.equal(b.x,a.x);}}
  for(const [i,e] of g.edges.entries()){const a=l.positions.get(e.from),b=l.positions.get(e.to),r=route(a,b,i,l,true);assert.ok(r.d.startsWith('M')&&!r.d.includes('NaN'));if(b.band>a.band)assert.match(r.d,/ H\d+(?:\.\d+)? V\d+(?:\.\d+)? H/); }
 }
});
test('native hierarchy branch and cycle preserve exact source and target ports',()=>{
 for(const f of ['order','payment']){
  const g=graph(f),original=JSON.stringify(g),l=layout(g,480,true);
  for(const [i,e] of g.edges.entries()){const a=l.positions.get(e.from),b=l.positions.get(e.to),r=route(a,b,i,l,true);assert.ok(r&&Number.isFinite(r.labelX)&&Number.isFinite(r.labelY));assert.ok(!r.d.includes('NaN'));
   // Parse all coordinates from valid SVG path grammar; endpoint must touch
   // corresponding target side or top/bottom, never a fabricated node.
   const tokens=r.d.match(/[MCHV]|-?\d+(?:\.\d+)?/g);let cursor=[0,0],cmd;
   for(let k=0;k<tokens.length;){cmd=tokens[k++];if(cmd==='M')cursor=[+tokens[k++],+tokens[k++]];else if(cmd==='H')cursor[0]=+tokens[k++];else if(cmd==='V')cursor[1]=+tokens[k++];else if(cmd==='C'){k+=4;cursor=[+tokens[k++],+tokens[k++]];}else assert.fail(cmd);}
   const [x,y]=cursor;assert.ok((y===b.y+H/2&&(x===b.x-9||x===b.x+W+9))||(x===b.x+W/2&&(y===b.y-9||y===b.y+H+9)),e.from+'→'+e.to+' '+r.d);
  }assert.equal(JSON.stringify(g),original);
 }
});
test('one-column narrow wrap and repeated toggles are deterministic',()=>{
 const g=graph('long-route'),a=layout(g,220,true),b=layout(g,220,false),c=layout(g,220,true);
 assert.equal(a.columns,1);assert.ok(a.bands>1);assert.equal(b.bands,1);assert.deepEqual(a,c);
});
