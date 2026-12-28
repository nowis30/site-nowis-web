// Controllers only. WebXR gripSpace and the target ray are different poses.
// Keep the system's aiming ray untouched, even while correcting a bad setting.
import {Euler,Quaternion,Vector3} from './three.js'

export const handIndex=src=>src?.handedness==='left'?0:src?.handedness==='right'?1:-1
const rad=Math.PI/180
const limit=(value,i)=>Number.isFinite(value)?Math.min(i<3?100:90,Math.max(i<3?-100:-90,Math.round(value))):0
function profile(values){
 const v=Array.from({length:6},(_,i)=>limit(values?.[i],i))
 return {v,shift:new Vector3(v[0],v[1],v[2]).multiplyScalar(.001),
  rotation:new Quaternion().setFromEuler(new Euler(v[3]*rad,v[4]*rad,v[5]*rad,'YXZ'))}
}
export function createFit(){
 let sides=[profile(),profile()]
 function restore(saved){sides=[profile(saved?.[0]),profile(saved?.[1])]}
 function change(which,axis,amount){
  sides=sides.map((s,i)=>{
   if(which!==2&&which!==i)return s
   if(axis===-1)return profile()
   const v=s.v.slice()
   v[axis]+=amount
   return profile(v)
  })
 }
 function apply(src,transform,p,q){
  p.copy(transform.position);q.copy(transform.orientation).normalize()
  const offset=sides[handIndex(src)]
  if(!offset||src.hand)return
  // Translation is expressed in the physical grip's axes. Angle changes
  // pivot about that corrected point, with no orbit about the head or table.
  p.add(temp.copy(offset.shift).applyQuaternion(q))
  q.multiply(offset.rotation)
 }
 const temp=new Vector3()
 return {change,restore,apply,snapshot:()=>sides.map(s=>s.v.slice())}
}
export const fit=createFit()
