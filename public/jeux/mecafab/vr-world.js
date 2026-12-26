import {touchPlot} from './world-touch.js'
import * as T from './three.js'
import {V,group,box} from './engine.js'
import {batch,clean} from './track.js'
import {clamp} from './physics.js'
import {terrain,part,names,palette,hex,radius} from './world.js'

// A shared plot, displayed as a movable scale model. All positions stay on the same grid.
export function worldTable(scene,{button,text,rect,refresh,exit,shared,invite,blueprint=null}){
 const land=shared?.land||terrain(blueprint),pivot=new T.Group(),map=new T.Group()
 scene.add(pivot);pivot.add(map)
 const board=group()
 for(let x=-radius;x<=radius;x++)for(let z=-radius;z<=radius;z++){
  box(board,.974,.10,.974,(x+z)%2?0x92d678:0xa5df89,x,-.05,z,0)
 }
 const d=2*radius+1
 box(board,d,.38,d,0x49946d,0,-.28,0,0)
 box(board,d,.37,d,0xeca966,0,-.65,0,0)
 map.add(batch(board))
 const pointers=[0,1].map(()=>{
  const marker=new T.Mesh(new T.BoxGeometry(1.025,1.025,1.025),new T.MeshBasicMaterial({transparent:true,opacity:.53,depthWrite:false}))
  marker.visible=false;map.add(marker);return marker
 })
 const start=new T.ArrowHelper(new V(0,0,-1),new V(),1,0xffc700,.53,.55)
 start.visible=false;map.add(start)
 const prototypes=new Map(),batches=new Map(),inverse=new T.Matrix4(),ray=new T.Ray()
 const touch=touchPlot(scene,land,map,refresh,rebuild)
 let scale=blueprint?.061:.098,focus=new V(),rotation=.43
 function place(){
  if(touch.active){
   pivot.position.set(0,-.411,-.644);pivot.scale.setScalar(scale*.207)
  }else{pivot.position.set(0,-.68,-1.81);pivot.scale.setScalar(scale)}
  pivot.rotation.y=rotation
  map.position.copy(focus).negate()
  pivot.updateMatrixWorld(true);inverse.copy(map.matrixWorld).invert()
 }
 function rebuild(){
  start.visible=!!shared?.map.route.length
  if(start.visible){
   const {size,route}=shared.map,[x,z,a]=route[0]
   start.position.set(x/size-Math.sin(a)*.45,1.08,-z/size+Math.cos(a)*.45)
   start.setDirection(new V(Math.sin(a),0,-Math.cos(a)))
  }
  const sets=new Map()
  for(let p of land.items.values()){
   let k=p.t*8+p.c
   if(!sets.has(k))sets.set(k,[])
   sets.get(k).push(p)
  }
  for(let [k,m] of batches)if(!sets.has(k))m.visible=false
  const matrix=new T.Matrix4()
  for(const [k,items] of sets){
   if(!prototypes.has(k))prototypes.set(k,batch(part({...items[0],r:0})))
   const sample=prototypes.get(k)
   let mesh=batches.get(k)
   if(!mesh||mesh.instanceMatrix.count<items.length){
    if(mesh){mesh.removeFromParent();mesh.dispose()}
    mesh=new T.InstancedMesh(sample.geometry,sample.material,Math.max(8,items.length*2))
    map.add(mesh);batches.set(k,mesh)
   }
   mesh.visible=true;mesh.count=items.length
   items.forEach(({x,y,z,r},i)=>mesh.setMatrixAt(i,matrix.makeRotationY(r*Math.PI/2).setPosition(x,y+.5,z)))
   mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null
  }
  place()
 }
 function point(r,i,click=false){
  const marker=pointers[i]
  marker.visible=false
  if(!r||touch.active&&land.mode!=='move')return null
  if(touch.active){map.updateWorldMatrix(true,false);inverse.copy(map.matrixWorld).invert()}
  ray.copy(r).applyMatrix4(inverse)
  const p=land.target(ray)
  if(!p)return null
  marker.position.set(p.x,p.y+.5,p.z)
  marker.material.color.setHex(land.mode==='remove'?0xff3015:land.mode==='move'?0xffd512:0x0084ff)
  marker.visible=true
  marker.scale.setScalar(1);marker.rotation.y=0
  const preview=land.project(p)
  if(preview){
   const box=new T.Box3()
   for(const q of preview.pieces)box.expandByPoint(new V(q.x,q.y+.5,q.z))
   box.getCenter(marker.position);box.getSize(marker.scale).addScalar(1)
   marker.material.color.setHex(preview.ok?0x13d883:0xff3015)
   if(!preview.ok)click=false
  }
  const where=marker.getWorldPosition(new V())
  if(click){
   if(land.mode==='move'){focus.set(p.x,p.y,p.z);land.mode='add';place()}
   else if(land.edit(p))rebuild()
   refresh()
  }
  return where
 }
 function reset(){focus.set(0,0,0);rotation=.43;scale=land.blueprint?.061:.098;place()}
 function toolbar(){
  rect(0,0,1600,488,'#e4f1ff')
  function b(label,x,y,w,fn,on=false,h=82){
   button(label,x,y,w,()=>{fn();refresh()},on,h)
  }
  b(shared?'Salon':'Atelier',19,16,203,exit)
  if(shared)b('Piloter',238,16,336,shared.ride,true)
  else b(land.label+'  ⇄',238,16,336,()=>{land.swap();reset();rebuild()})
  b('Annuler',591,16,222,()=>{if(land.undo())rebuild()})
  b('Rétablir',829,16,230,()=>{if(land.redo())rebuild()})
  b('Vue ↻',1075,16,225,()=>{rotation+=Math.PI/2;place()})
  b('Centrer',1317,16,262,reset)
  if(land.blueprint){
   b('Pivoter · '+land.r*90+'°',22,117,480,land.turn,true)
   b('Annuler la pose',522,117,475,land.cancel)
   b('−',1020,117,232,()=>{scale=clamp(scale/1.32,.048,.23);place()})
   b('+',1270,117,250,()=>{scale=clamp(scale*1.32,.048,.23);place()})
   text('Vise le sol. Quand le volume est vert, valide pour installer le décor.',800,285,44)
   text('En rouge, décale ton montage ou change de terrain.',800,388,40)
   return
  }
  const cycle=n=>{land.t=(land.t+n+names.length)%names.length;land.mode='add'}
  b('‹',22,117,106,()=>cycle(-1))
  text(names[land.t],312,158,41,'#13468f',341)
  b('›',492,117,106,()=>cycle(1))
  b('Poser',620,117,208,()=>land.mode='add',land.mode==='add')
  b('Retirer',845,117,210,()=>land.mode='remove',land.mode==='remove')
  b('Pivoter',1074,117,227,land.turn)
  b('Déplacer',1317,117,262,()=>land.mode='move',land.mode==='move')
  palette.forEach((col,i)=>{
   const x=24+i*116
   b('',x,221,101,()=>{land.c=i;land.mode='add'},land.c===i)
   rect(x+10,231,81,62,hex(col))
   if(i===land.c)text('✓',x+51,262,44,i===4?'#173254':'white')
  })
  b('−',970,221,120,()=>{scale=clamp(scale/1.32,.048,.23);place()})
  b('+',1104,221,120,()=>{scale=clamp(scale*1.32,.048,.23);place()})
  text(land.items.size+(land.items.size===1?' pièce':' pièces'),1410,260,37,'#1c4381',300)
  touch.sync()
  b(touch.active?'Au rayon':'À la main',20,324,285,()=>{
   if(touch.busy)return
   if(touch.active)scene.add(pivot);else touch.root.add(pivot)
   touch.toggle();reset()
  },touch.active,69)
  text(land.warning||(touch.active?touch.hint:land.mode==='add'?'Vise le sol ou une face pour poser la pièce.':land.mode==='move'?'Choisis le nouveau centre de ta maquette.':'Vise la pièce à démonter.'),951,360,36,'#102b54',1240)
  if(shared)text(shared.code+'   •   '+shared.people+' en ligne   •   '+shared.map.label,800,435,32,'#1554ad')
  else if(invite)b('Entre amis',565,403,470,invite,true,72)
  else text('Pince ou appuie sur la gâchette pour valider. Déplacer rapproche la zone choisie.',800,434,31,'#365b88')
 }
 rebuild()
 if(shared)shared.change=()=>{rebuild();refresh()}
 return {point,toolbar,touch,dispose(){
  if(shared)shared.change=null
  for(const m of batches.values()){m.removeFromParent();m.dispose()}
  for(const m of prototypes.values())clean(m)
  clean(pivot);touch.dispose()
 }}
}
