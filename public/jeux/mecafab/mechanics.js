import {Vector3 as V,Quaternion,Euler} from './three.js'
const teeth={gear12:12,gear24:24}
const point=p=>new V(p.x,p.y,p.z)
const rotation=p=>new Quaternion().setFromEuler(new Euler(p.rx,p.ry,p.rz,'ZYX'))
const axis=p=>new V(0,0,1).applyQuaternion(rotation(p))
const depths={shaft:.08,axle:0,screw:.105,pin:.114,washer:.146,nut:.31,gear12:.30,gear24:.30,crank:.22,pulley:.34,spool:.68,bearing:.69,wheel:.85,small:.57,tire:.64,prop:.35}
function grid(t){
 if(t==='rail')return [5,1]
 if(/^bar\d$/.test(t))return [+t[3],1]
 if(t==='p22'||t==='p32')return [+t[1],2]
 return []
}
// Project the click into the local plane of the host, even after a rotation.
export function aligned(q,host,hit,normal){
 const orientation=rotation(host),a=point(host),z=axis(host)
 const local=hit.clone().sub(a).applyQuaternion(orientation.clone().invert())
 let side=z.dot(normal)<0?-1:1,offset=depths[q.t]
 const [n,m]=grid(host.t),[w,h]=grid(q.t)
 const direction=(v,count)=>.69*(Math.max(0,Math.min(count-1,Math.round(v/.69+(count-1)/2)))-(count-1)/2)
 const delta=new V()
 if(n&&(offset!=null||w)){
  delta.set(direction(local.x,n),direction(local.y,m),0)
  if(w){offset=.182;if(w%2===0)delta.x+=.345;if(h%2===0)delta.y+=.345}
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
 const {x,y,z:depth}=a.add(delta.applyQuaternion(orientation)).addScaledVector(z,offset*side)
 if(teeth[host.t]&&teeth[q.t])orientation.multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),Math.PI/teeth[q.t]))
 if(side<0&&!teeth[q.t]&&!w)orientation.multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI))
 const e=new Euler().setFromQuaternion(orientation,'ZYX')
 if(n&&w){
  q={...q,jx:w%2?0:-.345,jy:h%2?0:-.345,js:side}
 }
 return {...q,x,y,z:depth,rx:e.x,ry:e.y,rz:e.z}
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
