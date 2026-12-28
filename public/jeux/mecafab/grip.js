import {fit} from './hand-fit.js'
import * as T from './three.js'
import {group,box,V} from './engine.js'
import {batch} from './track.js'
import {clamp} from './physics.js'

const S=Math.sin(.31),C=Math.cos(.31),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const delta=new V()
function glove(j){
 const g=group(),leather=0x163052,blue=j>0?0x1873ee:0xef591f
 box(g,.069,.091,.055,leather,j*.027,0,.025,.021)
 box(g,.066,.069,.05,blue,j*.029,-.004,.044,.02)
 box(g,.068,.053,.055,leather,j*.041,-.037,.078,.014).rotation.x=.55
 box(g,.073,.014,.051,0xffcc33,j*.04,-.027,.072,.005)
 for(let i=0;i<4;i++){
  let y=.036-i*.023
  box(g,.034,.021,.059,blue,j*.041,y,-.009,.009)
  box(g,.069-.004*i,.021,.027,leather,j*.009,y,-.035,.01)
  box(g,.023,.02,.038,0x315172,-j*.027,y,-.021,.009)
 }
 box(g,.039,.026,.069,0xe4f1ff,-j*.016,.026,.037,.012).rotation.y=j*.66
 const mesh=batch(g);mesh.name=j<0?'Gant gauche':'Gant droit';mesh.visible=false
 return mesh
}

function sample(h,src,frame,space,toSeat){
 if(!src||!frame||!space)return false
 if(src.hand){
  const joint=n=>{
   const j=src.hand.get(n)
   return j&&frame.getJointPose?.(j,space)?.transform.position
  }
  const index=joint('index-finger-tip'),thumb=joint('thumb-tip')
  const palm=joint('middle-finger-phalanx-proximal'),wrist=joint('wrist')
  if(!index||!thumb||!palm||!wrist)return false
  const middle=joint('middle-finger-tip'),ring=joint('ring-finger-tip')
  const size=clamp(delta.copy(wrist).distanceTo(palm),.06,.115)
  h.pinch=delta.copy(index).distanceTo(thumb)<(h.pinch?.039:.026)
  const curled=middle&&ring&&[middle,ring].every(t=>delta.copy(t).distanceTo(wrist)<size*(h.closed?1.12:.94))
  h.closed=!!(h.pinch||curled)
  if(h.pinch)h.pos.copy(thumb).lerp(index,.5)
  else h.pos.copy(palm).lerp(wrist,.2)
 }else{
  const q=src.gripSpace&&frame.getPose?.(src.gripSpace,space)
  if(!q||q.emulatedPosition)return false
  fit.apply(src,q.transform,h.pos,h.rotation)
  const b=src.gamepad?.buttons[1]
  h.closed=!!b&&(b.pressed||b.value>(h.closed?.28:.54))
  h.pinch=false
 }
 toSeat(h.pos,src.hand?null:h.rotation)
 return true
}

export function grips(seat,mount,wheel,air,toSeat){
 const limit=air?.53:1.45
 let oldMask=0,turn=0,pull=0,angle0=0,depth0=0,startTurn=0,startPull=0,gesture='',held=0,bare=false
 const hands=[-1,1].map(j=>{
  const gloveMesh=glove(j),point=new T.Mesh(new T.SphereGeometry(.017,12,8),new T.MeshBasicMaterial({color:0xffcf37}))
  wheel.add(gloveMesh);seat.add(point);point.visible=false
  return {j,glove:gloveMesh,point,pos:new V(),rotation:new T.Quaternion(),anchor:new V(),closed:false,active:false,src:null}
 })
 function drop(h){
  h.active=false;h.glove.visible=false;h.point.visible=false;h.closed=h.pinch=false
 }
 function reset(){
  for(const h of hands)drop(h)
  oldMask=0;gesture='';held=0;bare=false
 }
 function read(sources,frame,space,dt,controls,speed){
  let mask=0,action='',n=0,z=0,contact=false,hasPad=false,hasHand=false
  for(let i=0;i<2;i++){
   const h=hands[i],src=sources[i]
   if(src?.hand)hasHand=true
   else if(src?.gamepad)hasPad=true
   if(h.src!==src){drop(h);h.src=src;oldMask=0}
   if(!sample(h,src,frame,space,toSeat)){drop(h);continue}
   const p=h.pos,dx=p.x,dy=p.y+.377,dz=p.z+.431
   // Resolve the grip in the tilted wheel plane. Fore/aft travel is independent of roll.
   h.x=dx;h.y=air?dy/C:dy*C-dz*S;h.z=dz+dy*S/C
   const angle=Math.atan2(h.y,h.x)
   const x=air?.18*h.j:.166*Math.cos(angle-wheel.rotation.z)
   const y=air?.021:.166*Math.sin(angle-wheel.rotation.z)
   const a=wheel.rotation.z
   const reach=Math.hypot(h.x-x*Math.cos(a)+y*Math.sin(a),h.y-x*Math.sin(a)-y*Math.cos(a),h.z-(mount.position.z+.431))
   const near=reach<.126&&Math.hypot(h.x,h.y)>.063
   if(src.hand&&!h.active&&h.pinch&&p.y>-.085&&Math.abs(p.x)>.075)action=i?'restart':'quit'
   if(!h.closed||reach>.34||Math.hypot(dx,h.y)<.048)h.active=false
   else if(near&&!h.active){
    h.active=true
    const same=hands[1-i]
    if(same.active&&Math.hypot(x-same.anchor.x,y-same.anchor.y)<.086)h.active=false
    if(h.active){
     h.anchor.set(x,y,0)
     if(src.hand){
      wheel.add(h.glove);h.glove.position.copy(h.anchor)
      h.glove.rotation.set(0,0,air?0:Math.atan2(y*h.j,x*h.j))
     }else seat.add(h.glove)
     try{src.gamepad?.hapticActuators?.[0]?.pulse(.26,42)?.catch(()=>{})}catch{}
    }
   }
   if(h.active&&!src.hand){
    h.glove.position.copy(p);h.glove.quaternion.copy(h.rotation)
   }
   h.glove.visible=h.active
   h.point.visible=!h.active&&p.z<-.095
   h.point.position.copy(p);h.point.material.color.setHex(near?0x18f0a0:0xffc13b)
   if(near)contact=true
   if(h.active){mask|=1<<i;z+=h.z;n++}
  }
  if(hasPad||hasHand)bare=hasHand&&!hasPad
  if(bare){
   controls.gas=mask===3?1:0
   controls.brake=!mask&&speed>.45?1:0
  }
  if(n){
   const [left,right]=hands,h=mask===1?left:right
   const angle=mask===3?Math.atan2(right.y-left.y,right.x-left.x):Math.atan2(h.y,h.x)
   z/=n
   // Rebase when a second hand grabs or lets go, so steering never jumps.
   if(oldMask!==mask){
    turn=-wheel.rotation.z/limit;pull=(mount.position.z+.431)/.066
    angle0=angle;depth0=z;startTurn=turn;startPull=pull
   }
   let t=startTurn-wrap(angle-angle0)/limit,depth=startPull+(z-depth0)/.085
   const k=1-Math.exp(-24*dt)
   turn+=(clamp(t,-1,1)-turn)*k
   pull+=(clamp(depth,-1,1)-pull)*k
   controls.turn=Math.abs(turn)<.018?0:turn
   if(air)controls.pull=Math.abs(pull)<.06?0:pull
  }
  oldMask=mask
  if(!bare||n)action=''
  held=action&&gesture===action?held+dt:0;gesture=action
  const fire=held>=1&&held-dt<1?gesture:''
  return {n,bare,fire,hint:gesture?(gesture==='quit'?'Quitter':'Repartir')+'  '+Math.min(100,Math.floor(held*100))+' %':
    !n&&contact?'Serre pour saisir':!n&&bare?'Pince les deux poignées pour accélérer':''}
 }
 return {read,reset}
}
