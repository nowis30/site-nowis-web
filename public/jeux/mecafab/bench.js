import {aligned,speeds,motion,positions,obstructed,line,hardware} from './mechanics.js'
import * as T from './three.js'
import {V,group,half} from './engine.js'
import {plans,defs,P,make,tiles,panelSize,screwAt} from './parts.js'
import {batch,clean} from './track.js'
import {clamp} from './physics.js'
import {furniture,workshopRoom,screwdriver,handModel,axis,up,upright,cradle,wells,sample} from './bench-tools.js'

const Q=()=>new T.Quaternion(),rotation=p=>Q().setFromEuler(new T.Euler(p.rx,p.ry,p.rz,'ZYX'))
const point=p=>new V(p.x,p.y,p.z),turnAmount=Math.PI*.85
const angle=p=>Math.atan2(p.x,p.z+.486)
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const order=['base','axle','wheel','motor','screw','hood','body','wing','prop',...Object.keys(defs).filter(t=>!tiles.includes(t))]
const stock=Array.from(new Set(order))
const plates=[...stock.filter(t=>panelSize(t)), 'screw','locknut']
const colors=[0xf23927,0x1862e4,0xffb617,0x12b981,0xf2f6ff,0x20324b,0xff6717]
const needsTool=p=>['motor','prop'].includes(p.t)
const screw=p=>p.t==='screw'
const name=p=>defs[p.t][0]

export function workbench(scene,{db,save,tone,redraw,finish}){
 const frame=group(scene),table=group(frame),plate=group(table),assembly=group(plate)
 frame.name='Atelier MécaFab';frame.visible=false
 table.name='Établi';plate.name='Plateau tournant';plate.position.set(0,.042,-.486)
 frame.add(workshopRoom());table.add(furniture())
 const tool=screwdriver();table.add(tool)
 const hands=[0,1].map(i=>({...handModel(table,i),closed:false,blocked:true,src:null}))
 const material=new T.MeshBasicMaterial({color:0x22b7ff,transparent:true,opacity:.48,depthWrite:false,depthTest:false})
 const outline=new T.Mesh(new T.TorusGeometry(.021,.0025,6,32),new T.MeshBasicMaterial({color:0xffb311,depthTest:false}))
 outline.renderOrder=6;outline.visible=false;table.add(outline)
 const cache=new Map(),bins=[],mounted=[]
 const cues=wells.map((p,i)=>{
  const m=new T.Mesh(new T.TorusGeometry(.051,.0024,6,36),new T.MeshBasicMaterial({color:0x46fbe6}))
  m.name='Repère '+(i+1);m.position.copy(p);m.position.y=.023;m.quaternion.copy(upright);table.add(m);return m
 })
 const inv=new T.Matrix4(),invQ=Q()
 let index,mode,ps,n,active,setup=false,scale=1,height=-.422,depth=0,page=0,color=-1,slotId
 let ghost,goal,waiting,driver,held,spinning,tip='',history=[],showMotion=false
 let bolts,handles=[],tray=stock,turn=0,hole=0,zoom=1,future=[],ropeStart=null
 let attach,freeGhost,clock=0,rates=new Map()
 const free=()=>mode==='free'
 const store=()=>db.slots[db.slot]
 const visible=()=>free()?store():ps.slice(0,n)
 function source(p){
  const key=p.t+'-'+p.c+'-'+(p.len||0)
  if(!cache.has(key)){
   const form=make(p.t,p.c)
   if(p.t==='rope'&&p.len)form.scale.x=p.len/2.07
   const mesh=batch(form)
   mesh.geometry.computeBoundingBox()
   const box=mesh.geometry.boundingBox
   cache.set(key,{mesh,box,center:box.getCenter(new V()),size:box.getSize(new V())})
  }
  return cache.get(key)
 }
 function bounds(p){
  return source(p).box.clone().applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(rotation(p))).translate(point(p))
 }
 function meshOf(p,container,ghosted=false){
  const m=source(p).mesh.clone()
  m.name=name(p);m.position.copy(point(p));m.quaternion.copy(rotation(p));container.add(m)
  if(ghosted){m.name='Cible '+name(p);m.material=material;m.renderOrder=4}
  return m
 }
 function local(m,v=new V()){
  return v.applyMatrix4(m.matrixWorld).applyMatrix4(inv)
 }
 function qLocal(m){return m.getWorldQuaternion(Q()).premultiply(invQ)}
 function place(m,p){if(p.t==="rope")m.scale.x=1;m.position.copy(point(p));m.quaternion.copy(rotation(p))}
 function say(s){if(tip!==s){tip=s;redraw()}}
 function pulse(hand,power=.32){
  try{hand?.src?.gamepad?.hapticActuators?.[0]?.pulse(power,42)?.catch(()=>{})}catch{}
 }
 function feedback(h,ok){pulse(h,ok?.45:.15);tone?.(ok)}
 function homeTool(){tool.position.copy(cradle);tool.quaternion.copy(upright);driver=null}
 function calibrate(pose){
  if(!pose)return
  const forward=new V(0,0,-1).applyQuaternion(pose.orientation)
  frame.position.copy(pose.position);frame.rotation.y=Math.atan2(-forward.x,-forward.z)
  setup=true
 }
 function updateMatrix(){
  table.position.set(0,height,depth)
  frame.updateMatrixWorld(true);inv.copy(table.matrixWorld).invert()
  invQ.copy(table.getWorldQuaternion(Q())).invert()
 }
 function fit(){
  const boundsAll=new T.Box3()
  for(const p of ps)boundsAll.union(bounds(p))
  const c=boundsAll.getCenter(new V()),d=boundsAll.getSize(new V())
  if(free()){
   // Leave working space below a chassis for its axles and tyres.
   scale=Math.min(.036,.33/Math.max(1,Math.hypot(d.x,d.z)),.231/Math.max(1,d.y))
   c.y=ps.length?boundsAll.min.y-1.15:-1.6
  }else{
   scale=Math.min(.055,.352/Math.max(1,Math.hypot(d.x,d.z)),.226/Math.max(1,d.y))
   c.y=boundsAll.min.y
  }
  scale*=zoom
  assembly.scale.setScalar(scale);assembly.position.copy(c).multiplyScalar(-scale)
 }
 function clearBins(){
  for(const b of bins)b.m.removeFromParent()
  bins.length=0
  for(const m of cues)m.visible=false
 }
 function fill(){
  clearBins()
  let choices=[]
  if(goal){
   const others=(tiles.includes(goal.t)?tiles:stock).filter(t=>t!==goal.t)
   choices=[P(others[(n*7+3)%others.length]),P(others[(n*7+8)%others.length])]
   choices.splice((n*5+index+1)%3,0,goal)
  }else if(free()&&!waiting)choices=tray.slice(page*3,page*3+3).map(t=>P(t,0,0,0,colors[color]))
  choices.forEach((p,i)=>{
   const m=meshOf(p,table),src=source(p),s=.108/Math.max(src.size.x,src.size.y,src.size.z)
   m.quaternion.copy(screw(p)?Q():p.t==='axle'?Q().setFromAxisAngle(up,half):Q())
   m.scale.setScalar(s)
   m.position.copy(wells[i]).sub(src.center.clone().multiplyScalar(s).applyQuaternion(m.quaternion))
   const bottom=src.box.clone().applyMatrix4(m.matrix.clone().compose(m.position,m.quaternion,m.scale)).min.y
   m.position.y+=.023-bottom
   m.name='Bac '+(i+1)+' · '+name(p)
   const center=src.center.clone().multiplyScalar(s).applyQuaternion(m.quaternion).add(m.position)
   bins.push({m,p,center,s})
  })
 }
 function target(p){
  ghost?.removeFromParent();ghost=null;goal=p
  if(p)ghost=meshOf(p,assembly,true)
  material.color.setHex(0x1dbbff)
  fill()
 }
 function cancelGrip(){
  if(held){
   material.color.setHex(0x1dbbff)
   held.mesh.removeFromParent()
   if(held.origin)held.origin.visible=true
  }
  held=null;spinning=null;freeGhost?.removeFromParent();freeGhost=null;homeTool()
  for(const h of hands){h.blocked=true;h.closed=false;h.g.visible=false}
 }
 function fixing(p){
  if(p.js)return screwAt(p)
  const b=bounds(p),c=b.getCenter(new V())
  return P('screw',c.x,b.max.y,c.z,undefined,0,0,-half)
 }
 function nutAt(p){
  const v=new V(p.jx,p.jy,-.407*p.js).applyQuaternion(rotation(p)).add(point(p))
  return P('locknut',v.x,v.y,v.z,undefined,p.rz,p.ry,p.rx+(p.js>0?Math.PI:0))
 }
 function needsClamp(i){
  if(ps[i].js)return true
  // Lock each structural section before starting the next one.
  if(plans[index][2]==='decor')return i===ps.length-1||plans[index][4].some(([start])=>start===i+1)
  return i===ps.length-1&&!ps.some(screw)
 }
 function rebuild(){
  cancelGrip();ropeStart=null;waiting=null;outline.visible=false;attach=null;tip='';showMotion=false
  ps=free()?store():plans[index][3]
  rates=speeds(ps)
  bolts=hardware(free()?ps:[])
  handles=Array.from(bolts.pairs,([i,j])=>({at:point(ps[i]),i:j}))
  n=mode==='guide'?db.counts[index]:ps.length
  assembly.clear();mounted.length=0;fit()
  visible().forEach((p,i)=>{
   const m=meshOf(p,assembly)
   mounted.push(m)
   if(free()?(p.js||needsTool(p)):needsClamp(i)){
    // The auxiliary fastening follows the moving mechanism, without adding mass twice.
    const q=fixing(p),fastener=meshOf(q,m)
    const inverse=rotation(p).invert()
    fastener.position.sub(m.position).applyQuaternion(inverse)
    fastener.quaternion.premultiply(inverse)
    if(p.js){
     const nut=meshOf(nutAt(p),m)
     nut.position.sub(m.position).applyQuaternion(inverse)
     nut.quaternion.premultiply(inverse)
    }
   }
  })
  target(mode==='guide'?ps[n]:null)
  if(goal&&(screw(goal)||goal.t==='locknut'))face(goal)
  updateMatrix()
 }
 function face(p){
  const a=axis.clone().applyQuaternion(rotation(p))
  if(Math.hypot(a.x,a.z)>.3)plate.rotation.y=-Math.atan2(a.x,a.z)
 }
 function load(i,next){
  if(active&&i===index&&mode===next&&slotId===db.slot)return
  if(i!==index||slotId!==db.slot){history=[];future=[];page=0;color=-1;tray=stock;turn=hole=0;zoom=1}
  active=frame.visible=true;index=i;mode=next;slotId=db.slot
  plate.rotation.y=.26;rebuild()
 }
 function hide(){
  if(!active)return
  active=frame.visible=false;cancelGrip();setup=false
 }
 function undo(){
  if(held||waiting||attach||ropeStart){rebuild();redraw();return}
  if(free()&&history.length){future.push(store().slice());db.slots[db.slot]=history.pop();save()}
  else if(mode==='guide'&&n>0){db.counts[index]--;save()}
  rebuild();redraw()
 }
 function redo(){
  if(!free()||!future.length||held||waiting||attach)return
  history.push(store().slice());db.slots[db.slot]=future.pop();save();rebuild();redraw()
 }
 function remember(){
  future=[]
  history.push(store().slice())
  if(history.length>48)history.shift()
 }
 function commit(item,replace){
  if(free()){
   remember()
   if(replace>=0)store()[replace]=item
   else store().push(item)
  }else{
   db.counts[index]++
   if(db.counts[index]===ps.length){
    if(!db.won.includes(index))db.won.push(index)
    void fetch('/api/jeux/podium',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({action:'score',game:'mecafab',score:db.won.length})}).catch(()=>{});
    mode='complete';save();rebuild();showMotion=!['decor','structure'].includes(plans[index][2]);finish();return
   }
  }
  save();rebuild();redraw()
 }
 function fasten(p,replace,removing=false){
  const m=meshOf(p,assembly)
  waiting={p,m,replace,turn:0,removing}
  target(null)
  face(p);homeTool();updateScrew();redraw()
 }
 function insert(p,replace=-1){
  if(attach&&p.t==='locknut'){
   meshOf(p,assembly);target(fixing(attach.p));face(goal);redraw();return
  }
  if(screw(p)){fasten(p,replace);return}
  const last=mode==='guide'&&needsClamp(n)
  if(last||free()&&(p.js||needsTool(p))){
   // The clamp is a temporary fixture. The part is committed only once secured.
   attach={p,replace}
   meshOf(p,assembly)
   if(free()&&p.js){target(nutAt(p));face(goal)}
   else target(fixing(p))
   redraw()
  }else commit(p,replace)
 }
 function updateScrew(){
  const {p,m}=waiting,turn=waiting.removing?1-waiting.turn:waiting.turn
  place(m,p);m.translateZ((1-turn)*.63);m.rotateZ(-turn*Math.PI*2)
  updateMatrix()
  const a=axis.clone().applyQuaternion(qLocal(m))
  const head=local(m,new V(0,0,.167))
  outline.visible=true;outline.position.copy(head);outline.quaternion.copy(qLocal(m))
  outline.material.color.setHex(driver?.engaged?0x42ffb0:0xffb312)
  return {a,head}
 }
 function useTool(h){
  const {a,head}=updateScrew()
  // Let the hand slide along the handle, keeping the tip planted. The old
  // snap could put the whole tool more than 10 cm away from the controller.
  const toHand=h.p.clone().sub(head),along=toHand.dot(a)
  const radial=toHand.clone().addScaledVector(a,-along).length()
  const engaged=along>(driver.engaged?.068:.079)&&along<(driver.engaged?.206:.18)
    &&radial<(driver.engaged?.055:.042)
  const orientation=qLocal(waiting.m)
  if(engaged){
   if(!driver.engaged){pulse(h);driver.last=h.q.clone()}
   const delta=h.q.clone().multiply(driver.last.clone().invert())
   const turn=(waiting.removing?-1:1)*angleDiff(0,2*Math.atan2(delta.x*a.x+delta.y*a.y+delta.z*a.z,delta.w))
   driver.last.copy(h.q)
   // A ratchet advances only on the tightening stroke. Ignore jumpy tracking.
   if(turn>.001&&turn<1.05){
    const old=Math.floor(waiting.turn*10)
    waiting.turn=Math.min(1,waiting.turn+turn/turnAmount)
    if(Math.floor(waiting.turn*10)!==old){pulse(h,.22);tone?.(true);redraw()}
   }
   const shaft=toHand.normalize()
   tool.quaternion.setFromUnitVectors(a,shaft).multiply(orientation)
   tool.position.copy(head).addScaledVector(shaft,.108)
  }else{
   tool.position.copy(h.p).addScaledVector(a,-.023);tool.quaternion.copy(orientation)
  }
  if(driver.engaged!==engaged){driver.engaged=engaged;redraw()}
  if(waiting.turn>=1){
   if(waiting.removing){
    remember();store().splice(waiting.replace,bolts.pairs.has(waiting.replace)?2:1);save();rebuild();feedback(h,true);redraw();return
   }
   const result=attach||waiting
   feedback(h,true);commit(result.p,result.replace)
  }
 }
 function pick(h){
  const p=h.p
  if(waiting)return p.distanceTo(cradle)<.092?{type:'tool'}:null
  const i=bins.findIndex(b=>b.m.visible&&p.distanceTo(b.center)<.077)
  if(i>=0)return {type:'bin',i}
  const radius=Math.hypot(p.x,p.z+.486)
  if(free()&&!attach&&!waiting&&!ropeStart&&!showMotion&&radius<.2*zoom&&p.y>.035){
   const at=assembly.worldToLocal(table.localToWorld(p.clone()))
   for(const handle of handles)if(handle.at.distanceTo(at)<.34)return {type:'part',i:handle.i}
   let best=.027/scale,match
   for(let i=ps.length-1;i>=0;i--){
    const q=ps[i]
    const d=bounds(q).distanceToPoint(at)
    if(d<best){best=d;match={type:'part',i}}
   }
   if(match)return match
  }
  if(radius>.15&&radius<.239&&Math.abs(p.y-.04)<.056)return {type:'rim'}
  return null
 }
 function grab(h,hit){
  if(!hit)return
  if(hit.type==='rim'){
   if(spinning||driver)return
   spinning={h,yaw:plate.rotation.y,angle:angle(h.p)};pulse(h);return
  }
  if(driver||held)return
  if(hit.type==='tool'){
   driver={h,engaged:false};pulse(h);redraw();return
  }
  const replace=hit.type==='part'?hit.i:-1
  const bin=replace<0?bins[hit.i]:null,p=bin?.p||ps[replace]
  const origin=bin?.m||mounted[replace]
  if(showMotion){say('Arrête le mécanisme avant de le modifier.');return}
  if(bolts.pairs.has(replace)){
   const j=bolts.pairs.get(replace)
   mounted[j].visible=false
   fasten(ps[j],j,true);return
  }
  if(replace>=0&&panelSize(p.t)){
   if(bolts.locked.has(replace)){say('Saisis une tête de vis puis dévisse-la au tournevis.');return}
   if(ps.slice(replace+1).some(q=>q.js)){
    say('Dévisse la dernière plaque avant de retirer son support.');return
   }
   if(p.js){
    origin.children[0].visible=false
    fasten(fixing(p),replace,true);return
   }
  }
  const mesh=meshOf(p,table)
  origin.visible=false;mesh.name='En main · '+name(p)
  held={mesh,p,h,origin,replace,base:h.q.clone().invert(),start:qLocal(origin),candidate:null}
  if(free()&&!goal)freeGhost=meshOf(p,assembly,true)
  pulse(h);say(name(p));redraw()
 }
 function candidate(h,q){
  const {p,replace}=held
  const loc=assembly.worldToLocal(table.localToWorld(h.p.clone()))
  const rot=qLocal(assembly).invert().multiply(q)
  const e=new T.Euler().setFromQuaternion(rot,'ZYX')
  const snap=v=>Math.round(v/half)*half,grid=v=>Math.round(v/.345)*.345
  const result={...p,rx:snap(e.x),ry:snap(e.y),rz:snap(e.z)}
  if(p.t==='rope'&&replace<0){
   const at=new V(grid(loc.x),grid(loc.y),grid(loc.z))
   if(!ropeStart)return {...result,x:at.x,y:at.y,z:at.z}
   return line(p,ropeStart,at)
  }
  loc.sub(source(p).center.clone().applyQuaternion(rotation(result)))
  Object.assign(result,{x:grid(loc.x),y:grid(loc.y),z:grid(loc.z)})
  const list=ps.filter((_,i)=>i!==replace)
  if(!list.length)return {...result,x:0,y:0,z:0}
  // Seat tyres on either end of a nearby axle, even with an imperfect wrist angle.
  let limit=.057/scale
  for(const a of list){
   const dx=loc.x-a.x,dy=loc.y-a.y,dz=loc.z-a.z
   if(['wheel','small','tire'].includes(p.t)&&a.t==='axle'){
    const u=axis.clone().applyQuaternion(rotation(a))
    for(const sign of [-1,1]){
     const v=point(a).addScaledVector(u,sign*1.91),d=v.distanceTo(loc)
     if(d<limit){limit=d;Object.assign(result,{x:v.x,y:v.y,z:v.z,rx:a.rx,ry:a.ry,rz:a.rz})}
    }
   }
   if(a.t==='base'&&p.t==='axle'&&Math.abs(dy)<1.15&&Math.abs(dz)<1){
    Object.assign(result,{x:a.x+(dx<0?-2.26:2.26),y:a.y,z:a.z,rx:0,ry:0,rz:0})
   }
   if(a.t==='base'&&p.t==='motor'&&Math.abs(dy)<1.5&&Math.abs(dz)<1.1)
    Object.assign(result,{y:a.y+.62,z:a.z,rx:0,ry:0,rz:0})
  }
  if(panelSize(p.t)&&list.some(a=>panelSize(a.t))){
   let best=.68,seat=null
   for(const a of list){
    if(!panelSize(a.t))continue
    const candidate=aligned(p,a,loc,loc.clone().sub(point(a)),{turn,hole})
    if(!candidate)continue
    const gap=point(screwAt(candidate)).distanceTo(loc)
    if(gap<best){seat=candidate;best=gap}
   }
   if(!seat||obstructed(seat,list))return null
   Object.assign(result,seat)
  }
  if(['screw','pin','shaft','gear12','gear24','washer','nut','pulley','crank'].includes(p.t)){
   let best=.54
   for(const a of list){
    const seat=aligned(p,a,loc,loc.clone().sub(point(a)))
    if(!seat)continue
    const gap=point(seat).distanceTo(loc)
    if(gap<best){best=gap;Object.assign(result,seat)}
   }
  }
  if(result.js)return result
  if(list.some(a=>a.t===p.t&&point(a).distanceTo(point(result))<.18))return null
  const b=bounds(result).expandByScalar(.21)
  return list.some(a=>bounds(a).intersectsBox(b))?result:null
 }
 function move(h){
  const {mesh,base,start,p,replace}=held
  const q=h.q.clone().multiply(base).multiply(start)
  const center=source(p).center
  const inBin=replace>=0&&h.p.distanceTo(new V(-.299,.081,-.341))<.095
  held.discard=inBin
  let destination=null
  if(goal&&p.t===goal.t){
   const at=local(ghost,center.clone())
   if(at.distanceTo(h.p)<.062)destination=goal
  }else if(!goal&&free()&&!inBin&&Math.hypot(h.p.x,h.p.z+.486)<.202*Math.max(1,zoom)&&h.p.y>=.02&&h.p.y<.36){
   destination=candidate(h,q)
   if(destination){
    const b=bounds(destination)
    if(b.min.y*scale+assembly.position.y<-.024||Math.max(...point(destination).toArray().map(Math.abs))>50)destination=null
   }
  }
  held.candidate=destination
  if(freeGhost){
   freeGhost.visible=!!destination
   if(destination){
    place(freeGhost,destination)
    if(ropeStart&&destination.len)freeGhost.scale.x=destination.len/2.07
   }
   freeGhost.updateMatrixWorld(true)
  }
  mesh.scale.setScalar(scale)
  if(ropeStart&&destination?.len)mesh.scale.x*=destination.len/2.07
  // Keep the solid part in the player's grip. Only the translucent preview
  // snaps to the selected hole until release, even for an off-centre hole.
  mesh.quaternion.copy(destination?qLocal(ghost||freeGhost):q)
  mesh.position.copy(h.p).sub(center.clone().multiply(mesh.scale).applyQuaternion(mesh.quaternion))
  if(held.locked!==!!destination){
   held.locked=!!destination
   material.color.setHex(destination?0x20ff94:0x1dbbff)
   if(destination)pulse(h,.16)
  }
  say(inBin?'Relâche dans le bac orange pour retirer':destination?free()&&p.t==='rope'&&!ropeStart?'Relâche au départ de la corde':destination.js?'Relâche puis place l’écrou et la vis':'Relâche pour fixer la pièce':goal&&goal.t!==p.t?'Autre pièce · relâche pour réessayer':name(p)+' · rapproche-la du montage')
 }
 function release(h){
  if(spinning?.h===h){spinning=null;redraw()}
  if(driver?.h===h){homeTool();redraw()}
  if(held?.h!==h)return
  const {candidate,replace,discard,mesh,origin}=held
  held=null;mesh.removeFromParent();freeGhost?.removeFromParent();freeGhost=null
  material.color.setHex(0x1dbbff);tip=''
  if(discard){remember();store().splice(replace,1);save();rebuild();feedback(h,true)}
  else if(candidate){
   feedback(h,true)
   const vehicle=store().some(p=>['base','wheel','tire','small','body','wing'].includes(p.t))
   if(!goal&&replace<0&&store().length>=(vehicle?80:200)){
    origin.visible=true;say(vehicle?'80 pièces maximum par véhicule.':'200 pièces maximum dans cet atelier.');return
   }
   if(!goal&&replace<0&&candidate.t==='rope'&&!ropeStart){
    ropeStart=point(candidate)
    const marker=meshOf(P('washer',candidate.x,candidate.y,candidate.z,0xffb617),assembly)
    marker.name='Départ de la corde'
    for(const b of bins)b.m.visible=b.p.t==='rope'
    say('Reprends la corde et relâche son autre bout.');redraw();return
   }
   insert(candidate,replace)
  }else{origin.visible=true;feedback(h,false);say('Pièce remise en place · essaie encore')}
  redraw()
 }
 function animate(t){
  const kind=free()?'libre':plans[index][2]
  for(const [i,m] of mounted.entries()){
   const p=ps[i]
   place(m,p)
   motion(m,p,i,kind,rates,t)
   if(['wheel','small','tire','prop'].includes(p.t))m.rotateZ(t*(p.t==='prop'?9:4))
   if(kind==='tourne'&&p.t==='fin'){
    const a=p.rz+t*2;m.rotation.z=a;m.position.set(-Math.sin(a)*1.35,4.603+Math.cos(a)*1.35,p.z)
   }
   if(kind==='roue'&&p.t==='bar9')m.rotation.z=p.rz+t*.74
   if(kind==='roue'&&p.t==='sling'){
    const a=(i-7)*Math.PI/4+t*.74;m.position.x=Math.cos(a)*2.756;m.position.y=3.742+Math.sin(a)*2.756
   }
   if(kind==='danse'&&p.t==='bar3')m.rotation.z=p.rz+.44*Math.sin(t*4)
  }
 }
 function update(sources,xr,space,dt,recenter,stick,visible,adjusting=false){
  if(!active)return
  if(!setup||recenter){
   if(recenter){cancelGrip();tip='';redraw()}
   calibrate(space&&xr?.getViewerPose?.(space)?.transform)
  }
  if(!visible){if(held||driver||spinning){cancelGrip();tip='';redraw()}else cancelGrip();return}
  if(!spinning&&!driver&&!adjusting)plate.rotation.y+=stick*dt*2
  clock+=dt
  if(showMotion)animate(clock)
  updateMatrix()
  if(waiting)updateScrew()
  material.opacity=.45+.12*Math.sin(clock*5)
  for(const [i,h] of hands.entries()){
   const src=sources[i],s=sample(src,xr,space,h.closed)
   if(!s||h.src!==src){
    if(held?.h===h||driver?.h===h||spinning?.h===h){cancelGrip();tip='';redraw()}
    h.src=src;h.closed=false;h.blocked=true;h.g.visible=false
    if(!s)continue
   }
   h.p=s.p.applyMatrix4(inv);h.q=s.q.premultiply(invQ)
   h.g.visible=true;h.g.position.copy(h.p)
   h.g.quaternion.copy(h.q)
   if(s.hand)h.g.quaternion.identity()
   h.joints(src,xr,space)
   const hit=adjusting?null:pick(h)
   h.near=!!hit
   h.hit=hit;h.pose(s.closed,h.near)
   if(adjusting)h.blocked=true
   else if(!s.closed)h.blocked=false
   const down=s.closed&&!h.blocked
   if(down&&!h.closed)grab(h,hit)
   if(down&&spinning?.h===h){
    plate.rotation.y=spinning.yaw+angleDiff(angle(h.p),spinning.angle)
    updateMatrix()
   }
   if(down&&held?.h===h)move(h)
   if(down&&driver?.h===h)useTool(h)
   if(!down&&h.closed)release(h)
   h.closed=down
  }
  cues.forEach((m,i)=>m.visible=!!bins[i]&&hands.some(h=>h.g.visible&&h.hit?.type==='bin'&&h.hit.i===i))
 }
 function message(){
  if(waiting){
   const pct=Math.floor(waiting.turn*10)*10+' %'
   return pct+(waiting.removing?'   •   Dévisser   •   ':'   •   ')+(driver?driver.engaged?waiting.removing?'Tourne à gauche, puis ramène le poignet.':'Tourne à droite, puis ramène le poignet.':'Approche la pointe du cercle orange.':'Prends le tournevis orange à droite.')
  }
  if(tip)return tip
  if(ropeStart)return 'Reprends la corde et relâche son autre bout.'
  if(attach&&goal?.t==='locknut')return 'Place l’écrou derrière les deux plaques, sur le repère bleu.'
  if(attach&&goal?.t==='screw')return 'Insère la vis dans le trou bleu, puis prends le tournevis.'
  if(mode==='complete')return plans[index][2]==='decor'?'Décor terminé ! Place-le sur ton terrain.':'Montage terminé ! Le mécanisme est prêt.'
  if(mode==='preview')return 'Observe le modèle. Saisis le bord du plateau pour le tourner.'
  if(goal)return name(goal)+'   •   Saisis la pièce, aligne-la sur le bleu et relâche sur le vert.'
  return bins.map(b=>name(b.p)).join('    •    ')
 }
 return {frame,load,hide,update,undo,redo,message,
  plates(){tray=tray===stock?plates:stock;page=0;tip='';fill()},
  get filtered(){return tray===plates},
  get angle(){return turn*90},
  get anchor(){return positions[hole]},
  rotate(){turn=(turn+1)%4;tip='Orientation de la prochaine plaque · '+turn*90+'°'},
  shift(){hole=(hole+1)%positions.length;tip='Trou de la prochaine plaque · '+positions[hole]},
  zoom(d){zoom=clamp(zoom+d,.75,1.5);fit();updateMatrix();if(waiting)updateScrew()},
  get size(){return Math.round(zoom*100)+' %'},
  get active(){return active},get mode(){return mode},
  get pending(){return !!(waiting||attach||ropeStart)},get busy(){return !!(held||driver||spinning)},
  get motion(){return showMotion},get count(){return n},
  get labels(){return bins.map(b=>name(b.p))},
  get page(){return page},get pages(){return Math.ceil(tray.length/3)},
  get tint(){return color<0?'Originale':['Rouge','Bleu','Jaune','Vert','Blanc','Nuit','Orange'][color]},
  near(i){return hands[i]?.g.visible&&hands[i].near},
  configure(x,y){depth=clamp(depth+x,-.12,.112);height=clamp(height+y,-.545,-.29);updateMatrix()},
  center(){setup=false},
  turn(d){plate.rotation.y+=d*half;updateMatrix()},
  change(d){const k=Math.ceil(tray.length/3);page=(page+d+k)%k;tip='';fill()},
  paint(){color=(color+2)%(colors.length+1)-1;fill()},
  animate(){tip='';showMotion=!showMotion;if(!showMotion)mounted.forEach((m,i)=>place(m,ps[i]))},
  dispose(){cancelGrip();for(const h of hands)h.dispose();for(const {mesh} of cache.values()){mesh.geometry.dispose();mesh.material.dispose()}material.dispose();clean(frame)}
 }
}
