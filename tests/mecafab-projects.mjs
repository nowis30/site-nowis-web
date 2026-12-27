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
assert.equal(plans.filter(p=>p[1]===2).length,8)
for(const plan of plans.slice(20,30)){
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
import {defs,assemble,P,screwAt,panelSize} from '../public/jeux/mecafab/parts.js'
import {aligned,line,speeds} from '../public/jeux/mecafab/mechanics.js'
import {V} from '../public/jeux/mecafab/engine.js'
assert.equal(plans.length,36)
assert(!defs.cube)
for(const [name,,kind,ps] of plans){
 assert(ps.every(p=>Object.hasOwn(defs,p.t)),name)
 if(kind==='roule'||kind==='vole')assert.deepEqual(measure(ps).problems,[],name)
}
const kiosk=plans.find(p=>p[0]==='Kiosque du parc')[3]
assert.equal(kiosk.filter(p=>p.t==='screw').length,18)
for(const [name,,kind,ps] of plans){
 if(kind!=='structure')continue
 const model=assemble(ps),edges=new Map(),used=new Set()
 const hole=(v,n)=>Array.from({length:n},(_,i)=>.69*(i-(n-1)/2)).some(h=>Math.abs(v-h)<.0001)
 for(const [i,p] of ps.entries()){
  if(panelSize(p.t)){edges.set(i,new Set());continue}
  if(p.t==='locknut'){assert.equal(ps[i-1].t,'screw');continue}
  assert.equal(p.t,'screw')
  assert.equal(ps[i+1].t,'locknut')
  const bolt=model.children[i],nut=model.children[i+1]
  assert(bolt.localToWorld(new V(0,0,-.512)).distanceTo(nut.position)<.00001)
  assert(nut.localToWorld(new V(0,0,-.512)).distanceTo(bolt.position)<.00001)
  const passes=[.105,.287].map(d=>{
   const point=bolt.localToWorld(new V(0,0,-d)),hits=[]
   for(const j of edges.keys()){
    const t=ps[j].t,[w,h]=panelSize(t)
    const v=model.children[j].worldToLocal(point.clone())
    if(hole(v.x,w)&&((hole(v.y,h)&&Math.abs(v.z)<.0001)||
         (t.startsWith('rail')&&Math.abs(v.y-.411)<.0001&&Math.abs(v.z+.345)<.0001)))hits.push(j)
   }
   assert.equal(hits.length,1,name+' vis '+i+' à '+d+' : '+hits)
   const key=point.toArray().map(x=>Math.round(x*10000)).join()
   assert(!used.has(key),name+' trou réutilisé '+i)
   used.add(key)
   return hits[0]
  })
  const [a,b]=passes
  assert.notEqual(a,b)
  edges.get(a).add(b);edges.get(b).add(a)
 }
 const connected=new Set([0])
 for(const j of connected)for(const k of edges.get(j))connected.add(k)
 assert.equal(connected.size,edges.size,name+' pièce détachée')
 console.log(name,ps.length,used.size/2,'fixations vérifiées')
}
const q=aligned(P('p22'),P('bar7'),new V(.68,.06,.09),new V(0,0,1))
assert(Math.abs(screwAt(q).x-.69)<1e-5)
assert.equal(speeds(plans.find(p=>p[2]==='gears')[3]).get(9),-1.2)
assert.equal(line(P('rope'),new V(),new V(0,3,4)).len,5)
console.log('36 plans, trous du kiosque, écrous, corde et transmission OK')
import {migrateFrames} from '../public/jeux/mecafab/frames.js'
import {obstructed,positions} from '../public/jeux/mecafab/mechanics.js'
const old={counts:plans.map(()=>0),won:[0,31],slots:[[P('bar5')],[],[]]}
old.counts.splice(30,4,19,53,87,144)
migrateFrames(old,plans)
const once=structuredClone(old)
migrateFrames(old,plans)
assert.deepEqual(old,once)
assert.deepEqual(old.won,[0,31]);assert.deepEqual(old.slots[0],[P('bar5')])
for(const i of [30,31,32,33]){
 assert.equal(plans[i][3][old.counts[i]-1].t,'locknut')
 if(i%2)assert.equal(old.counts[i],plans[i][3].length)
}
const backing=P('p55'),up=new V(0,0,1)
for(const t of Object.keys(defs).filter(t=>panelSize(t)&&!t.startsWith('rail'))){
 for(let turn=0;turn<4;turn++)for(const hole of positions.keys())for(const sign of [1,-1]){
  const next=aligned(P(t),backing,new V(.69,0,sign*.1),up.clone().multiplyScalar(sign),{turn,hole})
  assert(!obstructed(next,[backing]))
  assert(obstructed(next,[backing,next]))
  const b=screwAt(next)
  assert(new V().copy(b).distanceTo(new V(.69,0,sign*.287))<1e-6)
 }
}
const rail=P('rail6'),flat=aligned(P('p36'),rail,new V(.345,.5,-.345),new V(0,1,0))
assert(!obstructed(flat,[rail]))
assert(new V().copy(screwAt(flat)).distanceTo(new V(.345,.698,-.345))<1e-6)
assert(obstructed(flat,[rail,P('screw',.345,.698,-.345)]))
console.log('Progression, trous, angles, collisions et traverse à 90° OK')
import {hardware} from '../public/jeux/mecafab/mechanics.js'
for(const [name,,kind,ps] of plans){
 if(kind!=='structure')continue
 const fix=hardware(structuredClone(ps))
 assert.equal(fix.locked.size+fix.pairs.size,ps.length,name)
 assert.equal(fix.pairs.size,ps.filter(p=>p.t==='screw').length*2)
}
