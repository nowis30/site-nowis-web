import {cell,layout,loadPlot,maxPieces,pack,place,unpack} from '../../public/jeux/mecafab/circuit.js'
import {initial,step} from '../../public/jeux/mecafab/physics.js'
export function initPlot(r,rows){
 const items=loadPlot(rows)
 r.map=layout(items,r.air);r.rev=0
 r.versions=new Map()
}
export function plotData(r){
 return {type:'plot',rev:r.rev,rows:Array.from(r.map.items.values(),pack),air:r.air}
}
export function resetPilot(p){
 const {room:r,s}=p
 if(!r.map?.spawn)return
 const index=r.phase==='race'?s.gate:0
 place(s,r.map,0,index)
 p.updated=0
}
export function roam(p,on){
 const r=p.room
 if(on&&!r.map.spawn)throw Error('Libère une case au sol.')
 p.riding=on;p.ready=false;p.updated=0
 p.s=initial(p.v);p.s.course=[]
 if(on){place(p.s,r.map,(p.id-1.5)*3.6);if(r.air)p.s.time=.001}
 r.last=Date.now()
}
export function cruise(p,now,empty){
 if(!p.ws||!p.riding)return
 if(now-(p.updated||0)>800)p.input=empty()
 step(p.v,p.s,p.input,1/60,p.room.map)
 if(p.s.ended)resetPilot(p)
 if(p.input.gas||p.input.brake||p.input.turn||p.input.pull)p.room.last=now
}
export function editPlot(p,m,send){
 const r=p.room,items=r.map.items
 if(p.riding||p.ready)throw Error('Reviens en construction pour modifier le monde.')
 if(!p.history)p.history=[[],[]]
 const [undo,redo]=p.history
 const action=m.action
 let op
 if(action==='undo'||action==='redo'){
  const stack=action==='undo'?undo:redo
  op=stack.at(-1)
  if(!op)throw Error('Aucune modification à reprendre.')
 }else{
  const piece=unpack(m.piece),key=cell(piece)
  const before=items.get(key)
  if(m.rev<(r.versions.get(key)||0)||!Number.isSafeInteger(m.rev)||m.rev>r.rev||
     (action==='add'?!!before:action!=='remove'||!before||pack(before).join()!==pack(piece).join()))
    throw Error('Cette case a changé. Choisis à nouveau.')
  op={key,before,after:before?undefined:piece}
 }
 const {key,before,after}=op,adding=action==='undo'?before:after
 if(adding&&items.size>=maxPieces)throw Error('Monde plein · retire une pièce.')
 if(adding)items.set(key,adding)
 else items.delete(key)
 if(action==='undo')redo.push(undo.pop())
 else if(action==='redo')undo.push(redo.pop())
 else{undo.push(op);redo.length=0;if(undo.length>150)undo.shift()}
 r.last=Date.now();r.versions.set(key,++r.rev)
 r.map=layout(items,r.air)
 const patch={type:'patch',rev:r.rev,piece:pack(before||after),remove:!adding,by:p.id}
 let reset=false
 for(const q of r.players){
  // A later edit by someone else invalidates older undo entries for just this cell.
  if(q!==p&&q.history)q.history=q.history.map(h=>h.filter(o=>o.key!==key))
  if(q.ready){q.ready=false;reset=true}
  if(q.riding&&adding&&!r.air&&adding.y===0&&adding.t!==7&&
     Math.round(q.s.x/r.map.size)===adding.x&&Math.round(-q.s.z/r.map.size)===adding.z){
    if(r.map.spawn)resetPilot(q)
    else{roam(q,false);reset=true}
  }
  send(q.ws,{...patch,undo:!!q.history?.[0].length,redo:!!q.history?.[1].length})
 }
 return reset
}
