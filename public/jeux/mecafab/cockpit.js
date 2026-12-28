import {grips} from './grip.js'
import * as T from './three.js'
import {V,group,box,cyl,ring,bounds} from './engine.js'
import {batch} from './track.js'
import {clamp} from './physics.js'

const ink=0x152338,black=0x0b1424,slate=0x344868,steel=0xafc3dc,ice=0xe1f6ff,gold=0xffbd28
const up=new V(0,1,0),forward=new V(0,0,-1)

// Models are built nose toward -X. The track rotates them so forward is -Z.
export function cockpit(ps,air){
 const part=t=>ps.find(p=>p.t===t)
 const cabin=part(air?'window':'cab')||part('window')
 const base=part(air?'body':'base')||part('base')||part('body')
 const anchor=cabin||base||part(air?'wing':'motor')||ps[0]
 const double=!air&&cabin?.t==='cab'
 const accent=(air?part('body')||part('wing'):part('hood')||part('roof')||part('side')||part('motor'))?.c??0x197afa
 const offset=double?.14:0
 const eye=new V(anchor.x+(cabin?.t==='cab'?.02:0),
  anchor.y+(double?.13:cabin?(air?.91:.72):air?1.64:1.55),anchor.z+offset/.55)
 const seat=group(),neutral=new V(),relative=new V(),alignment=new T.Quaternion()
 let inside=true,needsOrigin=true,steer=0,pull=0,cutaway,hidden=[],rotors=[]
 seat.name=air?'Cockpit':'Poste de conduite'
 // Only the local view opens the opaque toy shell. Opponents and physics keep all parts.
 function obstructs(p,g){
  if(p.t==='window'||p.t==='cab')return true
  const b=bounds(g)
  if(b.max.z<eye.z-.66||b.min.z>eye.z+.66)return false
  if(b.min.x<eye.x+.4&&b.max.x>eye.x-1.55&&b.max.y>eye.y-.55&&b.min.y<eye.y+.44)return true
  return b.min.x<eye.x&&b.max.y>eye.y-.21&&b.min.y<eye.y+.24
 }
 const trim=group(),control=group(),needles=[]
 const w=air?.485:.606,mid=offset
 // Dashboard with a recessed display, fasteners, rocker switches and vent slots.
 box(trim,2*w,.26,.29,ink,mid,-.234,-.81,.055)
 box(trim,2*w+.025,.045,.305,slate,mid,-.119,-.81,.021)
 box(trim,2*w,.017,.014,accent,mid,-.277,-.656,.005)
 box(trim,.773,.137,.042,black,0,-.185,-.657,.019)
 box(trim,2*w-.02,.417,.098,ink,mid,-.478,-.722,.027)
 box(trim,2*w-.04,.09,.114,black,mid,-.434,-.704,.021)
 // Speed at left, throttle at right. Tick marks and needles are actual 3D parts.
 for(const side of [-1,1]){
  const x=.327*side,y=-.352
  cyl(trim,.069,.024,slate,x,y,-.654,32)
  cyl(trim,.060,.012,black,x,y,-.637,32)
  ring(trim,.065,.005,steel,x,y,-.636)
  for(let i=-5;i<=5;i++){
   const tick=group(trim,x,y,-.627,i*.425)
   box(tick,.004,i%2?.008:.014,.004,i<=-4?0xff5947:ice,0,.049,0,.001)
  }
  const pointer=group()
  box(pointer,.005,.047,.005,gold,0,.019,0,.002)
  cyl(pointer,.009,.008,steel,0,0,0,12)
  const hand=batch(pointer)
  hand.position.set(x,y,-.621);seat.add(hand);needles.push(hand)
 }
 for(const j of [-1,1]){
  const x=mid+j*(w-.03)
  box(trim,.072,.44,1.33,ink,x,-.41,-.155,.03)
  box(trim,.081,.046,1.37,accent,x,-.19,-.156,.018)
  box(trim,.053,.026,.145,steel,x,-.157,-.19,.01)
  for(let i=0;i<3;i++)box(trim,.052,.012,.023,black,x,-.153,-.525+i*.052,.004)
  for(let k of [-1,1])cyl(trim,.009,.009,steel,.374*j,-.191+.05*k,-.634,8)
  const p=group(trim,x,0,-.684,0,0,air?.53:.33)
  box(p,.046,.646,.048,ink,0,.092,0,.018)
  box(p,.018,.644,.052,accent,j*.016,.092,0,.007)
  box(trim,.054,.82,.062,ink,x,0,.34,.016)
  box(trim,.064,.055,air?.94:1.02,slate,x,.343,air?-.035:-.075,.02)
  for(let k=0;k<3;k++){
   const bx=j*(.127+.045*k)
   box(trim,.037,.049,.025,black,bx,-.329,-.66,.009)
   box(trim,.023,.026,.014,k===0?gold:k===1?0x29e3bc:0xff5240,bx,-.328,-.643,.006)
  }
 }
 const brow=air?-.486:-.567
 box(trim,2*w,.052,.067,ink,mid,.34,brow,.02)
 box(trim,2*w-.05,.012,.045,accent,mid,.313,brow,.005)
 if(double)box(trim,2*w,.032,.86,slate,mid,.358,-.103,.014)
 box(trim,2*w,.054,1.62,black,mid,-.75,-.19,.015)
 box(trim,2*w,.70,.07,slate,mid,-.37,.43,.04)
 const chairs=double?[0,.53]:[0]
 for(const x of chairs){
  box(trim,.45,.135,.47,ink,x,-.555,.014,.046)
  box(trim,.45,.66,.112,ink,x,-.204,.288,.05)
  box(trim,.33,.29,.118,slate,x,.114,.305,.054)
  for(let j of [-1,1])box(trim,.036,.56,.028,accent,x+.154*j,-.202,.23,.009)
 }
 if(double){
  for(let j=-2;j<=2;j++)box(trim,.127,.011,.022,black,.505,-.193+j*.022,-.66,.004)
 }
 const column=group(trim,0,-.377,-.431,0,0,-.31)
 cyl(column,.039,.32,black,0,0,-.139)
 cyl(column,.058,.075,slate,0,0,-.06)
 if(air){
  for(const j of [-1,1]){
   box(control,.172,.035,.037,steel,j*.095,-.018,0,.014).rotation.z=-j*.23
   box(control,.049,.16,.056,black,j*.18,.021,.002,.022).rotation.z=-j*.12
   box(control,.043,.025,.052,slate,j*.189,.092,.004,.009)
   cyl(control,.015,.012,j<0?gold:0xff4039,j*.188,.092,.032)
  }
  box(control,.143,.085,.058,slate,0,0,.001,.025)
 }else{
  ring(control,.166,.018,black)
  ring(control,.166,.013,slate,0,0,.007)
  for(const j of [-1,1]){
   box(control,.137,.037,.023,steel,j*.09,0,0,.01).rotation.z=.13*j
   box(control,.058,.044,.028,ink,j*.099,0,.012,.009)
   for(let i=-1;i<=1;i++)cyl(control,.005,.007,i?ice:gold,j*.099+i*.016,.001,.029,10)
  }
  box(control,.038,.134,.022,slate,0,-.088,0,.009)
  box(control,.027,.039,.041,gold,0,.166,0,.008)
 }
 cyl(control,.063,.042,ink,0,0,.015,8)
 cyl(control,.046,.011,accent,0,0,.039,8)
 cyl(control,.03,.01,steel,0,0,.047,6)
 cyl(control,.016,.01,black,0,0,.054,6)
 const wheel=batch(control),mount=group(seat,0,-.377,-.431,0,0,-.31)
 mount.add(wheel);seat.add(batch(trim))
 const hands=grips(seat,mount,wheel,air,(p,q)=>{
  p.sub(neutral).applyQuaternion(alignment)
  if(q)q.premultiply(alignment)
 })
 function install(world){
  const {craft,body,spin,exterior}=world
  cutaway=exterior
  const a=eye.clone().add(body.position)
  seat.position.set(-a.z*.55,a.y*.55,a.x*.55)
  craft.add(seat)
  for(const [mesh,p] of spin){
   if(p.t==='prop'){
    // Avoid repeated flashes when a propeller crosses the pilot's sightline.
    mesh.material.transparent=true
    rotors.push(mesh)
   }else if(Math.abs(p.x-eye.x)<1.45&&Math.abs(p.z-eye.z)<1&&Math.abs(p.y-eye.y)<1.5)hidden.push(mesh)
  }
  setView(true)
 }
 function setView(value){
  hands.reset();inside=value;seat.visible=inside;needsOrigin=true
  if(cutaway)cutaway.visible=!inside
  for(const mesh of hidden)mesh.visible=!inside
  for(const mesh of rotors){mesh.material.opacity=inside?.12:1;mesh.material.depthWrite=!inside}
 }
 function calibrate(pose,recenter){
  if(!inside)return
  if((needsOrigin||recenter)&&pose){
   hands.reset();neutral.copy(pose.position);alignment.identity()
   if(recenter){
    const line=forward.clone().applyQuaternion(pose.orientation)
    alignment.setFromAxisAngle(up,Math.atan2(line.x,-line.z))
   }
   needsOrigin=false
  }
 }
 function update(rig,inputs,dt,pose,recenter,speed=0,held=false){
  if(!inside)return
  calibrate(pose,recenter)
  // Transform the reference space, leaving both tracked eyes and neck motion to WebXR.
  const craft=seat.parent
  rig.quaternion.copy(craft.quaternion).multiply(alignment)
  rig.position.copy(seat.position).applyQuaternion(craft.quaternion).add(craft.position)
  rig.position.sub(relative.copy(neutral).applyQuaternion(rig.quaternion))
  const k=held?1:1-Math.exp(-12*dt)
  steer+=(clamp(inputs.turn,-1,1)-steer)*k
  pull+=(clamp(inputs.pull,-1,1)-pull)*k
  needles[0].rotation.z=2.125-4.25*clamp(Math.abs(speed)/(air?100:60),0,1)
  needles[1].rotation.z=2.125-4.25*(inputs.gas||0)
  wheel.rotation.z=-steer*(air?.53:1.45)
  if(air)mount.position.z=-.431+pull*.066
 }
 return {seat,hands,calibrate,install,obstructs,update,setView,get needsOrigin(){return needsOrigin},get inside(){return inside}}
}
