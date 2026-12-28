import {fit} from './hand-fit.js'
import * as T from './three.js'
import {V,group,box,cyl,ring,half} from './engine.js'
import {batch} from './track.js'
import {navy,steel,yellow,blue,white,orange} from './parts.js'

export const wells=[-.16,0,.16].map(x=>new V(x,.074,-.208))
export const cradle=new V(.294,.126,-.317)
export const axis=new V(0,0,1)
export const up=new V(0,1,0)
export const upright=new T.Quaternion().setFromAxisAngle(new V(1,0,0),-half)
const mint=0x51e6bf,ink=0x142943,walnut=0x985832

// The tabletop is the local y=0 plane. One unit equals one metre.
export function furniture(){
 const g=group()
 const b=(x,y,z,w,h,d,c,r=0)=>box(g,w,h,d,c,x,y,z,r)
 // cyl() turns the cylinder axis toward Z. Tabletop disks need the original Y axis.
 const disk=(r,d,c,x,y,z,n=64)=>{const m=cyl(g,r,d,c,x,y,z,n);m.rotation.x=0;return m}
 const hoop=(r,d,c,x,y,z)=>{const m=ring(g,r,d,c,x,y,z);m.rotation.x=-half}
 // Birch worktop, steel lip, two cabinets, ruled cutting mat and turntable.
 b(0,-.039,-.475,1.31,.064,.755,walnut,.014)
 for(let i=0;i<9;i++)b(0,-.008,-.14-i*.083,1.307,.014,.082,i%2?0xeeb678:0xf8c78e,.003)
 b(0,-.064,-.106,1.27,.022,.024,navy,.005)
 for(let j of [-1,1]){
  b(j*.506,-.43,-.49,.239,.737,.62,ink)
  for(let i=0;i<4;i++){
   b(j*.506,-.166-i*.162,-.17,.216,.15,.022,blue,.008)
   b(j*.506,-.128-i*.162,-.151,.103,.014,.017,steel,.004)
  }
 }
 b(0,0,-.448,.826,.008,.619,0x144554,.016)
 for(let i=-9;i<=9;i++)b(i*.04,.0043,-.45,.0008,.0005,.554,0x39717a)
 for(let i=-6;i<=6;i++)b(0,.0043,-.45+i*.04,.762,.0005,.0008,0x39717a)
 disk(.213,.019,ink,0,.014,-.486)
 disk(.203,.014,0x286984,0,.03,-.486)
 disk(.193,.004,0x203d59,0,.039,-.486)
 for(const r of [.19,.146,.098,.047])hoop(r,.00084,r>.18?mint:0x467189,0,.041,-.486)
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24
  b(Math.sin(a)*.18,.0415,Math.cos(a)*.18-.486,.002,.001,i%4?.005:.013,i%4?steel:yellow).rotation.y=a
 }
 for(const [i,p] of wells.entries()){
  b(p.x,.01,p.z,.155,.018,.146,ink,.006)
  b(p.x,.019,p.z,.142,.005,.13,0x3c5673,.003)
  for(const k of [-1,1]){
   b(p.x+.074*k,.024,p.z,.006,.037,.14,blue,.002)
   b(p.x,.024,p.z+.07*k,.152,.037,.007,blue,.002)
  }
  for(let j=0;j<=i;j++)b(p.x+(j-i*.5)*.011,.031,p.z+.074,.006,.012,.002,white)
 }
 disk(.052,.017,ink,cradle.x,.012,cradle.z)
 disk(.045,.04,0xec9630,cradle.x,.031,cradle.z)
 hoop(.032,.004,navy,cradle.x,.052,cradle.z)
 // Magnetic tray for disassembly at the left.
 b(-.299,.019,-.341,.138,.023,.18,ink,.01)
 for(const k of [-1,1]){
  b(-.299+.067*k,.031,-.341,.008,.039,.182,orange,.003)
  b(-.299,.031,-.341+.087*k,.14,.039,.008,orange,.003)
  b(-.299,.032,-.341,.078,.002,.012,orange).rotation.y=k*.785
 }
 return batch(g)
}

export function workshopRoom(){
 const g=group(),b=(x,y,z,w,h,d,c,r=0)=>box(g,w,h,d,c,x,y,z,r)
 b(0,-.82,-.4,6,.044,6,0x657e95)
 for(let i=-7;i<=7;i++){
  b(i*.4,-.796,0,.006,.002,6,0x4c6982)
  b(0,-.796,i*.4,6,.002,.006,0x4c6982)
 }
 b(0,.46,-1.91,6,3,.08,0x91b7c8)
 b(0,1.92,0,6,.15,6,0xbdd4df)
 b(0,.17,2.54,6,3.5,.08,0x63899f)
 for(let j of [-1,1]){
  b(j*2.78,.3,0,.07,3.4,6,0x86abc3)
  b(j*2.73,.63,-.18,.055,1.39,2.65,0xfff1be)
  for(let i=-2;i<=2;i++)b(j*2.69,.63,-.18+i*.65,.046,1.45,.038,white)
  b(j*2.69,.63,-.18,.04,.04,2.65,white)
  for(let i=0;i<4;i++){
   const y=-.25+i*.44
   b(j*1.58,y,-1.62,1.06,.05,.46,walnut)
   for(let k=-1;k<=1;k++){
    const x=j*1.58+k*.333
    b(x,y+.126,-1.625,.308,.204,.356,[blue,yellow,orange,0x169581][(i+k+1)%4],.018)
    b(x,y+.126,-1.443,.16,.061,.012,white)
    b(x,y+.13,-1.432,.091,.019,.01,ink)
   }
  }
  for(let k of [-1,1])b(j*1.58+k*.533,.22,-1.57,.05,2.03,.07,ink)
 }
 b(0,.4,-1.83,1.98,1.6,.07,0x264762,.02)
 for(let i=-11;i<=11;i++)for(let j=0;j<15;j++)cyl(g,.009,.007,0x132b49,i*.083,j*.089-.225,-1.792,6)
 for(const side of [-1,1]){
  for(let i=0;i<3;i++){
   const x=side*(.65+.123*i),y=.67-.042*i
   box(g,.035,.32,.03,steel,x,y-.16,-1.754)
   ring(g,.054,.015,steel,x,y,-1.754);box(g,.054,.14,.041,i%2?yellow:orange,x,y-.29,-1.754)
  }
  const center=group(g,side*.744,-.042,-1.744)
  ring(center,.117,.032,yellow)
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6
   box(center,.043,.052,.045,yellow,.156*Math.sin(a),.156*Math.cos(a),0,0).rotation.z=-a
  }
 }
 b(0,1.17,-1.43,1.94,.11,.19,navy)
 b(0,1.106,-1.43,1.87,.018,.152,0xfff6dc)
 return batch(g)
}

export function screwdriver(){
 const g=group()
 cyl(g,.007,.098,steel,0,0,-.051,16)
 cyl(g,.014,.017,navy,0,0,-.024,12)
 cyl(g,.022,.106,0xff9d12,0,0,.023,24)
 cyl(g,.024,.017,ink,0,0,.075,24)
 cyl(g,.023,.012,yellow,0,0,-.029,24)
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4
  box(g,.007,.008,.077,i?ink:mint,.021*Math.sin(a),.021*Math.cos(a),.022,.003).rotation.z=-a
 }
 for(let i=0;i<2;i++)box(g,.011,.003,.013,ink,0,0,-.102,0).rotation.z=i*half
 box(g,.031,.005,.004,yellow,0,0,.084,.001)
 const m=batch(g);m.name='Tournevis à cliquet'
 return m
}

export function handModel(parent,side){
 const g=group(parent),mitt=group(g)
 g.name=side?'Main droite':'Main gauche'
 const j=side?1:-1,src=group()
 const band=side?blue:orange
 // Model space was built palm-down, with the palm centre at z=61 mm.
 // The grip is inside the curled fingers. Both thumbs face up at neutral.
 mitt.name='Gant de manette'
 mitt.rotation.z=-j*half
 mitt.position.set(j*.026,0,-.061)
 box(src,.068,.037,.078,navy,0,0,.061,.014)
 box(src,.069,.013,.053,band,0,.016,.066,.006)
 box(src,.074,.043,.028,ink,0,0,.103,.008)
 box(src,.073,.044,.008,yellow,0,0,.091,.003)
 mitt.add(batch(src))
 const fingers=[]
 for(let i=0;i<5;i++){
  const thumb=i===4,p=group(mitt,thumb?-j*.032:(i-1.5)*.016,0,thumb?.06:.029)
  const q=group()
  box(q,.015,.018,.039,band,0,0,-.018,.006)
  const tip=group(p,0,0,-.035),end=group()
  box(end,.014,.016,.029,0xe9f4fa,0,0,-.012,.005)
  tip.add(batch(end))
  p.add(batch(q));fingers.push({p,tip})
 }
 const target=new T.Mesh(new T.SphereGeometry(.008,10,8),new T.MeshBasicMaterial({color:yellow}))
 g.add(target)
 g.visible=false
 // Use measured finger joints when present. Controllers keep the coloured glove.
 const fingersXR=['thumb','index-finger','middle-finger','ring-finger','pinky-finger'].map((f,i)=>
  ['metacarpal','phalanx-proximal',...(i?['phalanx-intermediate']:[]),'phalanx-distal','tip'].map(k=>f+'-'+k))
 const skeleton=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshLambertMaterial(),24)
 skeleton.frustumCulled=false;skeleton.visible=false;g.add(skeleton)
 const inv=new T.Matrix4(),matrix=new T.Matrix4(),from=new V(),to=new V(),diff=new V(),dim=new V(),mid=new V()
 const q=new T.Quaternion(),color=new T.Color()
 function joints(src,frame,space){
  mitt.visible=true;skeleton.visible=false
  if(!src?.hand)return
  const at=(name,v)=>{
   const id=src.hand.get(name),joint=id&&frame.getJointPose?.(id,space)
   if(!joint)return false
   v.copy(joint.transform.position).applyMatrix4(inv)
   return true
  }
  g.updateWorldMatrix(true,false);inv.copy(g.matrixWorld).invert()
  let n=0
  for(const finger of fingersXR){
   if(!at('wrist',from))return
   for(let i=0;i<finger.length;i++){
    if(!at(finger[i],to))return
    diff.subVectors(to,from)
    const length=diff.length()
    if(length<.001||length>.16)return
    const r=i<2?.013:.0084
    dim.set(r,length*.50+.005,r)
    q.setFromUnitVectors(up,diff.normalize())
    skeleton.setMatrixAt(n,matrix.compose(mid.lerpVectors(from,to,.5),q,dim))
    skeleton.setColorAt(n++,color.setHex(i===finger.length-1?white:i<2?navy:band))
    from.copy(to)
   }
  }
  skeleton.count=n;skeleton.instanceMatrix.needsUpdate=true;skeleton.instanceColor.needsUpdate=true
  skeleton.visible=true;mitt.visible=false
 }
 return {g,joints,dispose:()=>skeleton.dispose(),pose(closed,near){
  target.visible=!closed;target.material.color.setHex(near?mint:yellow)
  fingers.forEach(({p:f,tip},i)=>{
   f.rotation.x=i===4?-.3:closed?-1.6:-.18
   f.rotation.y=i===4?j*(closed?-.43:.74):0
   tip.rotation.x=i===4?-.45:closed?-1.19:-.34
  })
 }}
}

// WebXR poses are expressed in the same reference space as the viewer.
export function sample(src,frame,space,wasClosed){
 if(!src||!space||!frame)return null
 const vec=p=>new V().copy(p),rot=q=>new T.Quaternion().copy(q).normalize()
 if(src.hand){
  const joint=name=>{
   const j=src.hand.get(name)
   return j&&frame.getJointPose?.(j,space)?.transform
  }
  const a=joint('thumb-tip'),b=joint('index-finger-tip'),w=joint('wrist')
  if(!a||!b||!w)return null
  const p=vec(a.position),closed=p.distanceTo(b.position)<(wasClosed?.043:.025)
  return {p:p.lerp(b.position,.5),q:rot(w.orientation),closed,hand:true}
 }
 const pose=src.gripSpace&&frame.getPose?.(src.gripSpace,space)
 if(!pose||pose.emulatedPosition)return null
 const grip=src.gamepad?.buttons[1]||src.gamepad?.buttons[0]
 const closed=!!grip&&(grip.pressed||grip.value>(wasClosed?.28:.56))
 const p=new V(),q=new T.Quaternion()
 fit.apply(src,pose.transform,p,q)
 return {p,q,closed,hand:false}
}
