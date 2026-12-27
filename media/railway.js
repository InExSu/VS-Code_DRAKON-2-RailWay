'use strict';
const host=acquireVsCodeApi(),svg=document.querySelector('#svg'),world=document.querySelector('#world');
const by=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
let rev=-1,graph,scale=1,x=0,y=0,extent={w:1,h:1},drag=null,hierarchy=null,trail=[];
function element(tag,attrs={},label){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(label!==undefined)e.textContent=label;return e;}
function update(){world.setAttribute('transform','translate('+x+' '+y+') scale('+scale+')');by('zoom').textContent=Math.round(scale*100)+'%';}
function fit(){const r=svg.getBoundingClientRect();scale=Math.max(.08,Math.min(1,Math.min((r.width-30)/extent.w,(r.height-30)/extent.h)));x=(r.width-extent.w*scale)/2;y=(r.height-extent.h*scale)/2;update();}
function zoom(f,cx,cy){const r=svg.getBoundingClientRect(),px=cx??r.width/2,py=cy??r.height/2,old=scale;scale=Math.min(4,Math.max(.08,scale*f));x=px-(px-x)*scale/old;y=py-(py-y)*scale/old;update();}
function select(e,title,lines){world.querySelectorAll('.selected').forEach(n=>n.classList.remove('selected'));e.classList.add('selected');by('selection').textContent=title;by('details').textContent=lines.filter(Boolean).join('\n');by('calls').replaceChildren();}
function bind(e,action){e.setAttribute('tabindex','0');e.setAttribute('role','button');e.addEventListener('click',ev=>{ev.stopPropagation();action()});e.addEventListener('keydown',ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();action()}});}
function render(g){
 graph=g;world.replaceChildren();by('title').textContent=(trail.length?trail.join(' / ')+' · ':'')+g.title;by('back').hidden=trail.length<2;by('calls').replaceChildren();by('summary').textContent=(g.profile==='modes'?'Управляющие состояния':'Структурный поток')+'\n'+g.nodes.length+' узлов · '+g.edges.length+' связей\n'+g.note;by('selection').textContent='Выберите станцию или рельсы';by('details').textContent='';
 const p=new Map(),rank=new Map(),rows=new Map();for(const id of g.entry)rank.set(id,0);
 if(!rank.size&&g.nodes.length)rank.set(g.nodes[0].id,0);
 const q=[...rank.keys()];while(q.length){const id=q.shift();for(const edge of g.edges.filter(e=>e.from===id))if(!rank.has(edge.to)){rank.set(edge.to,rank.get(id)+1);q.push(edge.to)}}
 let maxRank=Math.max(0,...rank.values());for(const node of g.nodes){if(!rank.has(node.id))rank.set(node.id,++maxRank);const col=rank.get(node.id),row=rows.get(col)||0;rows.set(col,row+1);p.set(node.id,{x:70+col*265,y:90+row*130});}
 extent={w:Math.max(390,140+maxRank*265+180),h:Math.max(260,180+Math.max(0,...rows.values())*130)};
 for(const [i,e] of g.edges.entries()){
  const a=p.get(e.from),b=p.get(e.to);if(!a||!b)continue;const group=element('g',{class:'edge','aria-label':e.from+' → '+e.to+' '+e.label});
  const endX=b.x-9,startX=a.x+170,mid=(startX+endX)/2,back=b.x<=a.x,off=45+(i%4)*9;
  const d=back?'M'+(a.x+80)+' '+(a.y+52)+' V'+(a.y+52+off)+' H'+(b.x-22)+' V'+(b.y+25)+' H'+endX:'M'+startX+' '+(a.y+25)+' C'+mid+' '+(a.y+25)+' '+mid+' '+(b.y+25)+' '+endX+' '+(b.y+25);
  group.append(element('path',{d,class:'track'}),element('path',{d,class:'track-inner','marker-end':'url(#arrow)'}),element('path',{d,class:'hit'}));
  if(e.label){const shown=e.label.includes(' — ')?e.label.split(' — ').at(-1):e.label;group.append(element('text',{x:back?b.x-22:mid,y:back?a.y+50+off:(a.y+b.y)/2+14,'text-anchor':'middle'},shown.length>15?shown.slice(0,14)+'…':shown));}
  bind(group,()=>select(group,'Переход: '+(g.nodes.find(n=>n.id===e.from)?.label||e.from)+' → '+(g.nodes.find(n=>n.id===e.to)?.label||e.to),[e.label,...e.steps]));world.append(group);
 }
 for(const n of g.nodes){const a=p.get(n.id),group=element('g',{class:'node '+n.kind,transform:'translate('+a.x+' '+a.y+')','aria-label':n.label});
 group.append(element('rect',{width:170,height:52,rx:8}),element('circle',{cx:14,cy:26,r:6}),element('text',{x:28,y:23},n.label.length>21?n.label.slice(0,20)+'…':n.label),element('text',{x:28,y:39,class:'kind'},(g.entry.includes(n.id)?'START · ':n.calls.length?'CALL · ':'')+n.kind.toUpperCase()));
 bind(group,()=>{select(group,n.label,[...n.details,...n.calls.map(s=>'Вставка: '+s)]);const current=hierarchy?.machines?.[trail.at(-1)];for(const label of n.calls){const child=current?.calls?.[label];if(child&&hierarchy.machines[child]){const b=document.createElement('button');b.textContent='Открыть '+child+' →';b.onclick=()=>{trail.push(child);render(hierarchy.machines[child].graph)};by('calls').append(b);}}});world.append(group);}
 fit();
}
by('back').onclick=()=>{if(trail.length>1){trail.pop();render(hierarchy.machines[trail.at(-1)].graph)}};by('fit').onclick=fit;by('plus').onclick=()=>zoom(1.25);by('minus').onclick=()=>zoom(.8);
svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect();zoom(e.deltaY<0?1.15:.87,e.clientX-r.left,e.clientY-r.top)},{passive:false});
svg.addEventListener('pointerdown',e=>{if(e.target.closest('.node,.edge'))return;drag={px:e.clientX,py:e.clientY,x,y};svg.setPointerCapture(e.pointerId)});
svg.addEventListener('pointermove',e=>{if(drag){x=drag.x+e.clientX-drag.px;y=drag.y+e.clientY-drag.py;update()}});
for(const type of ['pointerup','pointercancel'])svg.addEventListener(type,()=>{drag=null});
window.addEventListener('message',e=>{const d=e.data;if(d?.type!=='graph'||!Number.isSafeInteger(d.revision)||d.revision<=rev)return;rev=d.revision;by('error').hidden=!d.error;if(d.error){world.replaceChildren();by('calls').replaceChildren();by('back').hidden=true;hierarchy=null;trail=[];by('title').textContent='Ошибка схемы';by('error').textContent=d.error;by('summary').textContent='';by('details').textContent='';return;}hierarchy=d.hierarchy||null;trail=hierarchy?[hierarchy.root]:[];render(hierarchy?hierarchy.machines[hierarchy.root].graph:d.graph);if(d.bundleError)by('summary').textContent+='\nHierarchy: '+d.bundleError;});
host.postMessage({type:'ready'});
