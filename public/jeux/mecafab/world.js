import * as T from './three.js'
import {V,group,box,cyl,ring,half} from './engine.js'

export const palette=[0x216aeb,0xff5341,0xffb900,0x13b990,0xf2f7ff,0x394e70,0xa15bea,0xff7625]
export const names=['Bloc','Poutrelle','Pilier','Fenêtre','Toiture','Roue','Phare','Route','Hélice','Porte','Sapin','Panneau']
export const radius=14,ceiling=20
const navy=0x1c3050,chrome=0xd0e0ed,white=0xfaffff
export const hex=c=>'#'+c.toString(16).padStart(6,'0')
export function part({t,c,r}){
 const g=group(),color=palette[c]
 g.rotation.y=r*half
 const b=(x,y,z,w,h,d,col,rad=0)=>box(g,w,h,d,col,x,y,z,rad)
 const bolt=(x,y,z)=>cyl(g,.048,.028,chrome,x,y,z,6)
 switch(t){
 case 0:
  b(0,0,0,.984,.98,.984,color,.043)
  for(let j of [-1,1]){
   b(0,0,j*.489,.69,.64,.013,navy);b(0,0,j*.497,.637,.58,.012,color)
   for(let k of [-1,1])bolt(.387*k,.35,j*.49)
  }
  break
 case 1:
  for(let j of [-1,1]){
   b(0,.422*j,0,.99,.141,.95,color)
   for(let k of [-1,1])b(0,0,.38*k,.11,1.15,.105,color).rotation.z=j*.827
   b(.45*j,0,0,.087,.77,.79,navy)
   bolt(0,0,j*.442)
  }
  break
 case 2:
  b(0,0,0,.55,.96,.55,color)
  for(let j of [-1,1]){b(0,.416*j,0,.83,.151,.83,navy);b(0,.30*j,0,.662,.076,.662,chrome)}
  break
 case 3:
  b(0,0,0,.96,.96,.96,color,.035)
  for(let j of [-1,1]){
   b(0,0,.478*j,.82,.69,.025,navy)
   b(0,.018,.492*j,.709,.556,.02,0x49b6e9)
   b(-.175,.02,.505*j,.08,.5,.01,0xbafaff).rotation.z=-.36
   b(.065,0,.51*j,.05,.65,.02,navy)
  }
  break
 case 4:
  for(let i=0;i<5;i++)b(0,-.395+.191*i,-.4+.2*i,.977,.187,1-.2*i,color)
  b(0,0,0,.993,.109,1.31,color,.026).rotation.x=-.785
  break
 case 5:
  cyl(g,.49,.49,navy,0,0,0,24)
  for(let j of [-1,1]){
   ring(g,.331,.048,chrome,0,0,j*.249);cyl(g,.254,.118,color,0,0,j*.243,12)
   cyl(g,.126,.105,navy,0,0,j*.31,6);bolt(0,0,j*.37)
  }
  break
 case 6:
  b(0,-.35,0,.78,.29,.78,navy)
  b(0,.081,0,.601,.657,.601,0xffef93,.072)
  for(let j of [-1,1])for(let k of [-1,1])b(j*.299,.08,k*.299,.066,.635,.066,color)
  b(0,.418,0,.806,.143,.806,color)
  break
 case 7:
  b(0,-.04,0,.999,.884,.999,0x414e61)
  b(0,.41,0,.064,.02,.59,white)
  for(let j of [-1,1])b(j*.402,.41,0,.081,.02,.999,color)
  break
 case 8:
  for(let i=0;i<4;i++){
   const a=group(g,0,0,0,i*half+.33)
   box(a,.193,.391,.101,color,0,.294,0,.035).rotation.y=.3
   box(a,.192,.07,.123,white,0,.427,0).rotation.y=.3
  }
  cyl(g,.142,.41,navy);cyl(g,.091,.44,chrome,0,0,0,8)
  break
 case 9:
  b(0,0,0,.97,.99,.94,navy)
  for(let j of [-1,1]){
   b(0,-.033,.471*j,.746,.9,.024,color);b(.24,0,j*.489,.095,.097,.04,0xffde45)
   b(0,.225,j*.489,.41,.21,.022,navy)
  }
  break
 case 10:
  b(0,-.328,0,.205,.333,.205,0x925535)
  for(let i=0;i<3;i++)b(0,-.11+.215*i,0,.902-i*.222,.32,.902-i*.222,i===1?0x088856:color,.064)
  break
 case 11:
  b(0,0,0,.989,.987,.244,color,.044)
  for(let j of [-1,1])for(let k of [-1,1])for(let m of [-1,1])bolt(j*.35,k*.35,.128*m)
 }
 return g
}
function village(){
 const list=[],put=(x,y,z,t,c,r=0)=>list.push({x,y,z,t,c,r})
 // Atelier, toit en pente et porte de garage
 for(let x=-4;x<=-1;x++)for(let z=-3;z<=-1;z++){
  put(x,0,z,z===-1&&x===-3?9:0,4)
  put(x,1,z,z===-1||x===-1?3:0,0,x===-1?1:0)
  put(x,2,z,z===-2?0:4,1,z===-1?2:0)
 }
 // Grue, cabine et crochet
 for(let y=0;y<5;y++)put(3,y,-3,1,2)
 for(let x=0;x<6;x++)put(x,5,-3,1,2)
 put(3,6,-3,3,2);put(5,6,-3,0,5);put(0,4,-3,2,5);put(0,3,-3,5,1)
 for(let x=-7;x<8;x++)put(x,0,1,7,2,1)
 for(let x of [-6,-5,5,6])for(let z of [-5,-2,4])put(x,0,z,10,3)
 for(let x of [-4,4]){put(x,0,3,2,0);put(x,1,3,6,2)}
 for(let x=1;x<=3;x++)put(x,0,4,0,7)
 put(2,1,4,3,7);for(let x of [1,3])put(x,0,5,5,2)
 return list
}
const valid=p=>p&&['x','y','z','t','c','r'].every(k=>Number.isInteger(p[k]))&&Math.abs(p.x)<=radius&&Math.abs(p.z)<=radius&&p.y>=0&&p.y<ceiling&&names[p.t]&&palette[p.c]&&p.r>=0&&p.r<4
const key=p=>p.x+','+p.y+','+p.z
export function terrain(blueprint=null){
 const slots=[new Map(),new Map()],undo=[[],[]],redo=[[],[]]
 let slot=0,warning=''
 for(let i=0;i<2;i++){
  let items=i?[]:village()
  try{
   const data=localStorage.getItem('mf-world-'+i)
   if(data!==null)items=JSON.parse(data)
   if(!Array.isArray(items))throw Error()
  }catch{warning='Sauvegarde indisponible';items=i?[]:village()}
  for(let p of items)if(valid(p))slots[i].set(key(p),p)
 }
 try{slot=Number(localStorage.getItem('mf-world-slot')==='1')}catch{}
 const state={t:0,c:0,r:0,mode:'add',get slot(){return slot},get items(){return slots[slot]},
  get blueprint(){return blueprint},
  cancel(){blueprint=null;warning=''},
  project(p){
   if(!blueprint||!p)return null
   const pieces=blueprint.map(cell=>{
    let {x,z}=cell
    for(let i=0;i<state.r;i++)[x,z]=[z,-x]
    return {...cell,x:x+p.x,z:z+p.z,r:(cell.r+state.r)%4}
   })
   const ok=p.y===0&&pieces.every(q=>valid(q)&&!state.items.has(key(q)))
   return {ok,pieces}
  },
  get label(){return slot?'Terrain libre':'Village'},get warning(){return warning},
  get canUndo(){return !!undo[slot].length},get canRedo(){return !!redo[slot].length},
  swap(){slot=1-slot;state.mode='add';try{localStorage.setItem('mf-world-slot',String(slot))}catch{}},
  turn(){state.r=(state.r+1)%4;if(blueprint)warning=''},
  target(ray){
   let near=Infinity,hit,normal
   const cube=new T.Box3(),point=new V()
   if(!blueprint)for(let p of state.items.values()){
    cube.min.set(p.x-.5,p.y,p.z-.5);cube.max.set(p.x+.5,p.y+1,p.z+.5)
    if(!ray.intersectBox(cube,point))continue
    let d=point.distanceToSquared(ray.origin)
    if(d>=near)continue
    near=d;hit=p
    const delta=[point.x-p.x,point.y-p.y-.5,point.z-p.z]
    const axis=delta.map(Math.abs).indexOf(Math.max(...delta.map(Math.abs)))
    normal=['x','y','z'].map((k,i)=>axis===i?Math.sign(delta[i]):0)
   }
   if(state.mode!=='add'&&hit)return hit
   if(state.mode==='remove')return null
   const q={t:state.t,c:state.c,r:state.r}
   if(hit){q.x=hit.x+normal[0];q.y=hit.y+normal[1];q.z=hit.z+normal[2]}
   else{
    if(ray.direction.y>=-.0001||ray.origin.y<=0)return null
    ray.at(-ray.origin.y/ray.direction.y,point)
    q.x=Math.round(point.x);q.y=0;q.z=Math.round(point.z)
   }
   return valid(q)&&(blueprint||!state.items.has(key(q)))?q:null
  },
  edit(p){
   if(!valid(p)||state.mode==='move')return false
   const remove=state.mode==='remove'
   if(!blueprint&&remove!==state.items.has(key(p)))return false
   let item=remove?state.items.get(key(p)):p
   if(blueprint){
    const group=state.project(p)
    if(!group.ok||remove)return false
    item=group.pieces;blueprint=null
   }
   undo[slot].push([item,remove]);if(undo[slot].length>150)undo[slot].shift()
   redo[slot].length=0;return apply(item,remove)
  },
  undo(){return restore(undo,redo)},redo(){return restore(redo,undo)}
 }
 function apply(p,remove){
  for(const q of Array.isArray(p)?p:[p]){
   if(remove)state.items.delete(key(q));else state.items.set(key(q),q)
  }
  try{localStorage.setItem('mf-world-'+slot,JSON.stringify([...state.items.values()]));warning=''}catch{warning='Non enregistré sur cet appareil'}
  return {p,remove}
 }
 function restore(from,to){
  const op=from[slot].pop();if(!op)return false
  const [p,remove]=op;to[slot].push([p,!remove]);return apply(p,!remove)
 }
 return state
}
