import {panelSize,screwAt} from './parts.js'
import {Vector3 as V,Quaternion,Euler} from './three.js'
const teeth={gear12:12,gear24:24}
const point=p=>new V(p.x,p.y,p.z)
const rotation=p=>new Quaternion().setFromEuler(new Euler(p.rx,p.ry,p.rz,'ZYX'))
const axis=p=>new V(0,0,1).applyQuaternion(rotation(p))
const depths={shaft:.08,axle:0,screw:.105,pin:.114,washer:.146,nut:.31,gear12:.30,gear24:.30,crank:.22,pulley:.34,spool:.68,bearing:.69,wheel:.85,small:.57,tire:.64,prop:.35}
export const positions=['Centre','Gauche','Droite','Haut G','Haut D','Bas G','Bas D']
function anchor(w,h,index){
 const [i,j]=[[0,0],[-1,0],[1,0],[-1,1],[1,1],[-1,-1],[1,-1]][index]
 const pos=(n,k)=>.345*(k?k*(n-1):n%2?0:-1)
 return new V(pos(w,i),pos(h,j),0)
}
// Each folded rail has a second perforated face at a right angle.
function faces(p){
 const [w,h]=panelSize(p.t),o=rotation(p)
 const face=(center,rot,rows)=>({center,rot,size:[w*.345-.02,rows*.345-.02,.09],
   axes:[new V(1,0,0),new V(0,1,0),new V(0,0,1)].map(u=>u.applyQuaternion(rot))})
 const list=[face(point(p),o,h)]
 if(p.t.startsWith('rail'))list.push(face(point(p).add(new V(0,.411,-.345).applyQuaternion(o)),
   o.clone().multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2)),1))
 return list
}
function overlaps(a,b){
 const diff=a.center.clone().sub(b.center)
 const span=(box,u)=>box.axes.reduce((v,k,i)=>v+Math.abs(k.dot(u))*box.size[i],0)
 // In the sandbox all snapped orientations are quarter turns.
 return [...a.axes,...b.axes].every(u=>Math.abs(diff.dot(u))<span(a,u)+span(b,u)-.001)
}
export function obstructed(q,parts){
 const sheets=faces(q),bolt=point(screwAt(q)),z=axis(q)
 for(const p of parts){
  if(panelSize(p.t)&&faces(p).some(b=>sheets.some(a=>overlaps(a,b))))return true
  if(!p.js&&!['screw','pin','locknut'].includes(p.t))continue
  const head=point(p.js?screwAt(p):p),v=head.clone().sub(bolt)
  const depth=v.dot(z)
  if(Math.abs(depth)<.9&&v.addScaledVector(z,-depth).length()<.29)return true
  // A sheet cannot be put through another fastener.
  if(sheets.some(f=>{
   const d=head.clone().sub(f.center)
   return f.axes.every((u,i)=>Math.abs(d.dot(u))<f.size[i]+(i===2?.14:.12))
  }))return true
 }
 return false
}
// Project the click into the local plane of the host, even after a rotation.
export function aligned(q,host,hit,normal,{turn=0,hole=0}={}){
 const orientation=rotation(host),a=point(host),z=axis(host)
 const project=()=>hit.clone().sub(a).applyQuaternion(orientation.clone().invert())
 let local=project()
 if(host.t.startsWith('rail')&&local.z<-.13&&Math.abs(local.y-.411)<Math.abs(local.z)){
  const flange=faces(host)[1]
  a.copy(flange.center);orientation.copy(flange.rot);z.copy(flange.axes[2]);local=project()
 }
 let side=z.dot(normal)<0?-1:1,offset=depths[q.t]
 const [n,m]=panelSize(host.t)||[],[w,h]=panelSize(q.t)||[]
 const direction=(v,count)=>.69*(Math.max(0,Math.min(count-1,Math.round(v/.69+(count-1)/2)))-(count-1)/2)
 const delta=new V()
 if(n&&(offset!=null||w)){
  delta.set(direction(local.x,n),direction(local.y,m),0)
  if(w)offset=.182
 }else if(['shaft','axle'].includes(host.t)&&offset!=null){
  side=local.z<0?-1:1
  offset=host.t==='axle'?(['wheel','small','tire'].includes(q.t)?1.8:1.13):q.t==='nut'?.52:q.t==='washer'?.16:.34
 }else if(teeth[host.t]&&teeth[q.t]){
  const angle=Math.round(Math.atan2(local.y,local.x)*2/Math.PI)*Math.PI/2
  delta.set(Math.cos(angle),Math.sin(angle),0).multiplyScalar(.0575*(teeth[host.t]+teeth[q.t]))
  offset=0
 }else if((teeth[host.t]||host.t==='pulley')&&['crank','nut','shaft'].includes(q.t)){
  offset=q.t==='shaft'?0:q.t==='nut'?.41:.31
 }else if(['screw','pin'].includes(host.t)&&['nut','washer'].includes(q.t)){
  side=-1;offset=q.t==='nut'?.49:.24
 }else return null
 a.add(delta.applyQuaternion(orientation)).addScaledVector(z,offset*side)
 if(teeth[host.t]&&teeth[q.t])orientation.multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),Math.PI/teeth[q.t]))
 if(side<0&&!teeth[q.t]&&!w)orientation.multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI))
 if(n&&w){
  const joint=anchor(w,h,hole)
  q={...q,jx:joint.x,jy:joint.y,js:side}
  orientation.multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),turn*Math.PI/2))
  a.sub(joint.applyQuaternion(orientation))
 }
 const e=new Euler().setFromQuaternion(orientation,'ZYX')
 return {...q,x:a.x,y:a.y,z:a.z,rx:e.x,ry:e.y,rz:e.z}
}
export function line(q,a,b){
 const d=b.clone().sub(a),len=d.length()
 if(!(len>=.12&&len<=100))return null
 const {x,y,z}=a.clone().lerp(b,.5)
 return {...q,x,y,z,len,rx:0,rz:Math.atan2(d.y,d.x),ry:-Math.atan2(d.z,Math.hypot(d.x,d.y))}
}
// The first gear drives only its coplanar neighbours at the pitch distance.
export function speeds(ps){
 const first=ps.findIndex(p=>teeth[p.t]),rates=new Map()
 if(first<0)return rates
 rates.set(first,2.4)
 const axes=ps.map(axis)
 for(const [i,rate] of rates){
  const n=teeth[ps[i].t]
  if(!n)continue
  ps.forEach((p,j)=>{
   if(rates.has(j))return
   const dot=axes[i].dot(axes[j])
   if(Math.abs(dot)<.999)return
   const v=point(p).sub(point(ps[i])),dz=v.dot(axes[i]),r=v.addScaledVector(axes[i],-dz).length(),m=teeth[p.t]
   if(m&&Math.abs(dz)<.12&&Math.abs(r-.0575*(n+m))<.065)rates.set(j,-rate*n/m*Math.sign(dot))
   if(['shaft','axle','crank'].includes(p.t)&&r<.04&&Math.abs(dz)<.78)rates.set(j,rate*Math.sign(dot))
  })
 }
 return rates
}
export function motion(g,p,i,kind,rates,t){
 if(rates.has(i)){g.quaternion.copy(rotation(p));g.rotateZ(t*rates.get(i))}
 if(kind!=='lift')return
 const travel=.88*Math.sin(1.5*t)
 if([6,7,14].includes(i)){g.quaternion.copy(rotation(p));g.rotateZ(-travel/.55)}
 if(i===9||i===10){
  const dy=i===9?travel:-travel
  g.position.y=p.y+dy/2;g.scale.x=(2.07-dy)/2.07
 }else if(i===11||i===12)g.position.y=p.y+(i===11?travel:-travel)
}

// Plans copied into a sandbox keep independent screws and nuts.
// Index the pairs and the sheets they cross so editing cannot pull a bolted sheet loose.
export function hardware(parts){
 const pairs=new Map(),locked=new Set()
 for(const [i,p] of parts.entries()){
  if(p.t!=='screw'||parts[i+1]?.t!=='locknut')continue
  const z=axis(p),at=d=>point(p).addScaledVector(z,-d)
  if(at(.512).distanceTo(point(parts[i+1]))>.001)continue
  pairs.set(i,i);pairs.set(i+1,i)
  for(const [j,q] of parts.entries()){
   if(!panelSize(q.t))continue
   const planes=faces(q)
   if([.105,.287].some(d=>planes.some(f=>{
    const v=at(d).sub(f.center).applyQuaternion(f.rot.clone().invert())
    return Math.abs(v.z)<.001&&Math.abs(v.x)<f.size[0]&&Math.abs(v.y)<f.size[1]
   })))locked.add(j)
  }
 }
 return {pairs,locked}
}
