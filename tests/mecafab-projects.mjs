import assert from 'node:assert/strict'
import {plans,section} from '../public/jeux/mecafab/parts.js'
import {initial,measure,step} from '../public/jeux/mecafab/physics.js'
import {terrain} from '../public/jeux/mecafab/world.js'
import {loadPlot} from '../public/jeux/mecafab/circuit.js'
import {sources} from '../public/jeux/mecafab/shared-plot.js'

const data=new Map([['mf-world-slot','1']])
globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
const sites=[[-7,-7],[7,-7],[-7,7],[7,7]]
let count=0
assert.equal(plans.filter(p=>p[1]===2).length,6)
for(const plan of plans.slice(20)){
 const [name,d,kind,ps,stages,grid]=plan
 assert(stages.length>=4&&ps.every((_,i)=>section(plan,i)))
 assert.equal(new Set(ps.map(p=>[p.t,p.x,p.y,p.z].join())).size,ps.length,name)
 if(kind!=='decor'){
  assert(d===2&&ps.length>=40&&ps.length<=60)
  const v=measure(ps),s=initial(v)
  assert.deepEqual(v.problems,[])
  assert.deepEqual(v.warnings,[])
  for(let i=0;i<(v.air?600:300);i++)step(v,s,{gas:1,pull:.14,turn:0,brake:0},1/60)
  assert(!s.ended&&s.speed>10&&(!v.air||s.y>3),name+' '+JSON.stringify(s))
  console.log(name,ps.length,'pièces',Math.round(s.speed*3.6),'km/h',Math.round(s.y),'m')
  continue
 }
 assert(d===3&&ps.length>100&&ps.length===grid.length)
 const land=terrain(grid)
 assert.equal(land.items.size,count)
 assert(!land.edit({x:14,y:0,z:14,t:0,c:0,r:0}))
 assert.equal(land.items.size,count)
 const [x,z]=sites.shift(),target={x,y:0,z,t:0,c:0,r:0}
 for(let i=0;i<sites.length;i++)land.turn()
 assert(land.edit(target))
 assert.equal(land.items.size,count+ps.length)
 assert.equal(terrain().items.size,count+ps.length)
 assert(!terrain(grid).edit(target))
 land.undo();assert.equal(land.items.size,count)
 land.redo();count+=ps.length
 assert.equal(loadPlot(sources()[0].rows).size,count)
 land.mode='remove'
 assert(land.edit(Array.from(land.items.values()).at(-1)))
 assert.equal(land.items.size,count-1)
 land.undo();assert.equal(land.items.size,count)
 console.log(name,ps.length,'pièces',count,'dans le village')
}
assert.equal(sites.length,0)
