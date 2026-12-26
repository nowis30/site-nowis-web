import assert from 'node:assert/strict'
import {starter,loadPlot,layout,place} from '../../public/jeux/mecafab/circuit.js'
import {initial,measure,step,clamp} from '../../public/jeux/mecafab/physics.js'
import {plans} from '../../public/jeux/mecafab/parts.js'
import {initPlot,editPlot} from './shared.mjs'
const r={players:[]},a={room:r,id:0},b={room:r,id:1}
r.players.push(a,b)
initPlot(r,starter())
const op=(who,action,piece,rev=r.rev)=>editPlot(who,{action,piece,rev},()=>{})
const p=[7,0,-5,7,4,0]
assert(!r.map.error)
op(a,'add',p)
assert(r.map.error)
assert.throws(()=>op(b,'add',p,0))
op(b,'remove',p)
assert.throws(()=>op(a,'undo'))
op(b,'undo');op(b,'redo')
assert(!r.map.error)
assert.throws(()=>op(a,'add',[999,0,1,1,0,0]))
assert.throws(()=>loadPlot(Array(1001).fill(p)))
a.ready=true
assert(op(b,'add',[0,1,-4,1,2,0]))
assert(!a.ready)
console.log('Conflit de case, historique individuel, limites, confirmations et embranchement OK')
for(const air of [false,true]){
 const map=layout(loadPlot(starter()),air),v=measure(plans[+air][3]),s=initial(v)
 s.course=map.gates;place(s,map);s.time=.001
 for(let i=0;i<14000&&!s.ended;i++){
  const gate=map.gates[s.gate],next=map.gates[s.gate+1]
  let [x,z]=gate
  const d=Math.hypot(x-s.x,z-s.z),look=air?76:10
  if(next&&d<look){const f=1-d/look;x+=(next[0]-x)*f;z+=(next[1]-z)*f}
  const angle=Math.atan2(x-s.x,z-s.z)-s.heading
  step(v,s,{gas:+(s.speed<(air?28:9)),pull:air?clamp((32-s.y)*.065-s.vy*.08,-.6,.65):0,brake:0,
   turn:clamp((Math.atan2(Math.sin(angle),Math.cos(angle))-s.yaw*.24)*(air?3:1.25),-1,1)},1/60,map)
 }
 console.log(map.label,s.ended,s.gate)
 assert.equal(s.gate,44)
}
