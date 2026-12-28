import * as T from './three.js'
import {V,box,group} from './engine.js'
import {part,names,radius,ceiling} from './world.js'
import {batch,clean} from './track.js'
import {handModel,sample} from './bench-tools.js'
import {cell} from './circuit.js'

// Local and online worlds use the same authoritative edit path as the pointer.
export function touchPlot(scene,land,map,refresh,rebuild){
 const root=group(scene),deck=group()
 const tray=new V(0,-.321,-.229)
 box(deck,1.04,.041,.96,0xe7aa65,0,-.473,-.596,.01)
 box(deck,.997,.011,.92,0x174661,0,-.447,-.596,.004)
 box(deck,.18,.043,.153,0x2469ef,0,-.405,-.229,.009)
 box(deck,.16,.008,.137,0x80e7eb,0,-.381,-.229,.004)
 root.add(batch(deck));root.visible=false
 const hands=[0,1].map(i=>({...handModel(root,i),down:false,blocked:true}))
 let block,key,grab,centered=false
 const marker=new T.Mesh(new T.BoxGeometry(1.04,1.04,1.04),new T.MeshBasicMaterial({color:0x34ffad,transparent:true,depthTest:false,depthWrite:false,opacity:.48}))
 marker.visible=false;marker.renderOrder=5;map.add(marker)
 function show(p){
  const id=[p.t,p.c,p.r].join()
  if(key===id)return
  if(block)clean(block)
  key=id;block=batch(part(p));block.name='Pièce du distributeur';root.add(block)
 }
 function reset(){
  grab=null;marker.visible=false
  show(land);block.position.copy(tray);block.scale.setScalar(.082);block.quaternion.identity()
  block.visible=land.mode==='add'
 }
 function toggle(){
  root.visible=!root.visible;centered=false
  for(const h of hands){h.blocked=true;h.g.visible=false;h.down=false;h.near=false}
  reset()
 }
 function update(sources,frame,space,recenter,visible){
  if(!root.visible)return
  if(!visible||recenter){
   reset();for(const h of hands){h.g.visible=false;h.blocked=true}
   if(!visible)return
  }
  if(!centered||recenter){
   const pose=frame?.getViewerPose?.(space)?.transform
   if(pose){
    root.position.copy(pose.position)
    const f=new V(0,0,-1).applyQuaternion(pose.orientation)
    root.rotation.y=Math.atan2(-f.x,-f.z);centered=true
   }
  }
  root.updateMatrixWorld(true)
  const unit=map.getWorldScale(new V()).x
  const inverse=root.getWorldQuaternion(new T.Quaternion()).invert()
  for(const [i,h] of hands.entries()){
   const s=sample(sources[i],frame,space,h.down)
   if(!s||h.source!==sources[i]){
    if(grab?.h===h)reset()
    h.source=sources[i]
    h.g.visible=false;h.near=false;h.blocked=true;h.down=false;if(!s)continue
   }
   const p=root.worldToLocal(s.p.clone()),at=map.worldToLocal(s.p.clone())
   const x=Math.round(at.x),z=Math.round(at.z)
   const get=y=>land.items.get([x,y,z].join())
   const old=get(Math.floor(at.y))||get(Math.floor(at.y)-1)
   const remove=land.mode==='remove'
   h.near=remove?!!old:land.mode==='add'&&p.distanceTo(tray)<.071
   if(s.hand)h.g.quaternion.identity()
   else h.g.quaternion.copy(inverse).multiply(s.q)
   h.g.visible=true;h.g.position.copy(p);h.joints(sources[i],frame,space);h.pose(s.closed,h.near)
   if(!s.closed)h.blocked=false
   const down=s.closed&&!h.blocked
   if(down&&!h.down&&!grab&&h.near){
    grab={h,old:remove?old:null,from:p.clone()}
    if(remove)show(old)
    block.visible=true
   }
   if(grab?.h===h){
    if(down){
     block.position.copy(p);block.scale.setScalar(Math.max(.028,unit))
     const inRange=Math.abs(x)<=radius&&Math.abs(z)<=radius&&at.y>-.45&&at.y<ceiling+2&&p.distanceTo(tray)>.083
     let y=Math.max(0,Math.floor(at.y))
     if(!get(y-1)&&!get(y)&&![getSide(1,0),getSide(-1,0),getSide(0,1),getSide(0,-1)].some(Boolean)){
      while(y>0&&!get(y-1))y--
     }
     function getSide(dx,dz){return land.items.get([x+dx,y,z+dz].join())}
     while(y<ceiling&&get(y))y++
     grab.target=remove?(p.distanceTo(grab.from)>.054?grab.old:null):
      inRange&&y<ceiling&&Math.abs(at.y-y)<3?{x,y,z,t:land.t,c:land.c,r:land.r}:null
     marker.visible=!!grab.target
     if(marker.visible){
      const q=grab.target
      marker.material.color.setHex(remove?0xff552a:0x34ffad)
      marker.position.set(q.x,q.y+.5,q.z)
     }
    }else{
     const q=grab.target
     if(q&&(!grab.old||land.items.get(cell(q))===grab.old)&&land.edit(q))rebuild()
     reset();refresh()
    }
   }
   h.down=down
  }
 }
 return {root,update,toggle,get active(){return root.visible},get busy(){return !!grab},
  near:i=>root.visible&&(!!grab||hands[i]?.near),
  sync(){if(root.visible&&!grab)reset()},
  get hint(){return land.mode==='remove'?'Saisis une pièce, soulève-la et relâche pour retirer.':land.mode==='move'?'Vise la zone à rapprocher et valide.':'Prends '+names[land.t]+' dans le bac bleu. Relâche sur le vert.'},
  dispose(){for(const h of hands)h.dispose();clean(root)}
 }
}
