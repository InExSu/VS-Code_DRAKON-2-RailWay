'use strict';
// Layout only: node IDs and edge indices always refer to the unchanged graph.
// Export same deterministic geometry for the webview and independent tests.
(function (root,factory) {
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RailwayLayout=api;
})(typeof window!=='undefined'?window:globalThis,()=>{
 const W=170,H=52,PX=265,PY=130,M=70,BAND_GAP=70;
 function layout(graph,width,wrapped){
  const rank=new Map(),row=new Map(),rows=new Map(),out=new Map();
  for(const edge of graph.edges){if(!out.has(edge.from))out.set(edge.from,[]);out.get(edge.from).push(edge.to);}
  for(const id of graph.entry)rank.set(id,0);
  if(!rank.size&&graph.nodes.length)rank.set(graph.nodes[0].id,0);
  const q=[...rank.keys()];
  for(let i=0;i<q.length;i++){const id=q[i];for(const to of out.get(id)||[])if(!rank.has(to)){rank.set(to,rank.get(id)+1);q.push(to);}}
  let maxRank=Math.max(0,...rank.values());
  for(const node of graph.nodes){if(!rank.has(node.id))rank.set(node.id,++maxRank);const col=rank.get(node.id),r=rows.get(col)||0;rows.set(col,r+1);row.set(node.id,r);}
  const columns=wrapped?Math.min(maxRank+1,Math.max(1,Math.floor((Math.max(0,width)-2*M-W)/PX)+1)):maxRank+1;
  const bands=Math.max(1,Math.ceil((maxRank+1)/columns)),bandRows=Array(bands).fill(1),bandY=[];
  for(const [col,count] of rows){const band=Math.floor(col/columns);bandRows[band]=Math.max(bandRows[band],count);}
  let y=90;
  for(let band=0;band<bands;band++){bandY.push(y);y+=(bandRows[band]-1)*PY+H+BAND_GAP;}
  const positions=new Map();
  for(const n of graph.nodes){
   const col=rank.get(n.id),band=Math.floor(col/columns),local=col%columns,dir=band%2===0?1:-1;
   const display=dir===1?local:columns-1-local;
   positions.set(n.id,{x:M+display*PX,y:bandY[band]+row.get(n.id)*PY,rank:col,row:row.get(n.id),band,dir});
  }
  const right=M+(columns-1)*PX+W,extent={w:wrapped?Math.max(390,right+M):Math.max(390,140+maxRank*PX+180),h:wrapped?Math.max(260,y-BAND_GAP+50):Math.max(260,180+Math.max(0,...rows.values())*PY)};
  const crossings=new Map(),wrapOffsets=new Map();
  for(const [i,e] of graph.edges.entries()){const a=positions.get(e.from),b=positions.get(e.to);if(a&&b&&b.band===a.band+1&&b.rank===a.rank+1){const list=crossings.get(a.band)||[];list.push(i);crossings.set(a.band,list);}}
  for(const list of crossings.values())list.forEach((i,j)=>wrapOffsets.set(i,list.length===1?24:12+(j%5)*8));
  return {positions,extent,columns,bands,right,wrapOffsets};
 }
 function route(a,b,index,geometry,wrapped){
  if(!a||!b)return null;
  if(!wrapped){
   const endX=b.x,startX=a.x+W,mid=(startX+endX)/2,back=b.x<=a.x,off=45+(index%4)*9;
   return {d:back?'M'+(a.x+80)+' '+(a.y+H)+' V'+(a.y+H+off)+' H'+(b.x-22)+' V'+(b.y+25)+' H'+endX:'M'+startX+' '+(a.y+25)+' C'+mid+' '+(a.y+25)+' '+mid+' '+(b.y+25)+' '+endX+' '+(b.y+25),labelX:back?b.x-22:mid,labelY:back?a.y+50+off:(a.y+b.y)/2+14};
  }
  const ay=a.y+H/2,by=b.y+H/2,off=12+(index%5)*8;
  const edgePoint=(p,dir,gap=0)=>dir===1?p.x+W+gap:p.x-gap;
  if(a.band===b.band&&b.rank===a.rank+1){
   const sx=edgePoint(a,a.dir),ex=edgePoint(b,-a.dir),mid=(sx+ex)/2;
   return {d:'M'+sx+' '+ay+' C'+mid+' '+ay+' '+mid+' '+by+' '+ex+' '+by,labelX:mid,labelY:(ay+by)/2-10};
  }
  if(b.band===a.band+1&&b.rank===a.rank+1){
   // Last column joins the first column of the next, reversed band on
   // its outer side. Both ports face this gutter; direction follows source→target.
   const sx=edgePoint(a,a.dir),ex=edgePoint(b,a.dir),gutterOffset=geometry.wrapOffsets.get(index)??24,gx=a.dir===1?geometry.right+gutterOffset:M-gutterOffset;
   return {d:'M'+sx+' '+ay+' H'+gx+' V'+by+' H'+ex,labelX:gx,labelY:(ay+by)/2-7};
  }
  if(a.rank===b.rank&&a.row===b.row&&a.band===b.band){
   const sx=a.x+W,ex=a.x+W,gx=sx+off+14,gy=a.y+H+off;
   return {d:'M'+sx+' '+ay+' H'+gx+' V'+gy+' H'+(a.x+W/2)+' V'+(a.y+H),labelX:gx,labelY:gy-6};
  }
  if(a.band===b.band){
   // Same-band skip/back edge runs between node rows, then enters target
   // from below. No apparent extra connection or fabricated edge.
   const sx=a.x+W/2,ex=b.x+W/2,sy=a.y+H,ty=b.y+H,channel=Math.max(a.y,b.y)+H+off;
   if(a.row===b.row)return {d:'M'+sx+' '+sy+' V'+channel+' H'+ex+' V'+ty,labelX:(sx+ex)/2,labelY:channel-6};
  }
  // General cross-row/cross-band route through an outer track gutter.
  // Horizontal segments use empty row channels; vertical segments are outside all cards.
  const sx=a.x+W/2,ex=b.x+W/2,sy=a.y+H,ty=b.y,startY=sy+off,endY=b.y-off-10;
  const dir=a.dir,gx=dir===1?geometry.right+off:M-off;
  return {d:'M'+sx+' '+sy+' V'+startY+' H'+gx+' V'+endY+' H'+ex+' V'+ty,labelX:gx,labelY:(startY+endY)/2-6};
 }
 return {layout,route,W,H,PX,PY};
});
