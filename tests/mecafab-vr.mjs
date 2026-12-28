import * as T from '../public/jeux/mecafab/three.js'
import {workbench} from '../public/jeux/mecafab/bench.js'
import {furniture,cradle} from '../public/jeux/mecafab/bench-tools.js'
import {plans,defs} from '../public/jeux/mecafab/parts.js'
import assert from 'node:assert/strict'
const V=T.Vector3,Q=T.Quaternion
const scene=new T.Scene(),db={counts:plans.map(()=>0),won:[],slots:[[],[],[]],slot:0}
let saves=0,ticks=0,finish=0
const bench=workbench(scene,{db,save(){saves++},redraw(){},finish(){finish++},tone(){}})
const table=scene.getObjectByName('Établi')
// Raycast the actual batched furniture. No disk should rise through the assembly.
{
 const top=furniture(),plate=table.getObjectByName('Plateau tournant').position
 function surface(x,z){
  const ray=new T.Raycaster(new V(x,.5,z),new V(0,-1,0))
  return ray.intersectObject(top)[0].point.y
 }
 for(const [x,z] of [[0,0],[.11,0],[-.11,0],[0,.11],[0,-.11]]){
  const y=surface(plate.x+x,plate.z+z)
  assert(y<=plate.y && y>=plate.y-.002,'Turntable surface at '+y)
 }
 assert(Math.abs(surface(cradle.x,cradle.z)-.051)<.0001,'Screwdriver stand must lie flat')
 top.geometry.dispose()
}
const sources=[0,1].map(i=>({handedness:i?'right':'left',gripSpace:{i},gamepad:{buttons:[{},{value:0}]}}))
let active=0,positions=[new V(),new V()],qs=[new Q(),new Q()],lost=false
const frame={getViewerPose:()=>({transform:{position:new V(.076,.1,-.05),orientation:new Q().setFromAxisAngle(new V(0,1,0),.65)}}),getPose:({i})=>lost?null:{transform:{position:positions[i],orientation:qs[i]}}}
if(process.argv.includes('--hands')){
for(const src of sources)src.hand={get:name=>({i:src.gripSpace.i,name})}
frame.getJointPose=({i,name})=>{
 if(lost)return null
 const gap=sources[i].gamepad.buttons[1].value?.006:.028
 const position=positions[i].clone().add(new V(name==='thumb-tip'?-gap:gap,0,0))
 return {transform:{position,orientation:qs[i]}}
}
}
function tick(){ticks++;bench.update(sources,frame,{},1/72,false,0,true);scene.updateMatrixWorld(true)}
function hand(p,on,q=new Q()){
 positions[active]=p.clone();qs[active]=q;sources[active].gamepad.buttons[1].value=+on
 tick()
}
function mid(m){assert(m,'missing object');return m.localToWorld(m.geometry.boundingBox.getCenter(new V()))}
function bin(num){return table.children.find(m=>m.name.startsWith('Bac '+(num+1)+' ·'))}
function grab(pos){hand(pos,false);hand(pos,true);assert(bench.busy,'No grab '+pos.toArray())}
function drop(pos){hand(pos,true);hand(pos,false)}
function insert(){
 let m=table.getObjectByProperty('renderOrder',4)
 assert(m,'No target '+bench.message())
 let i=bench.labels.indexOf(m.name.slice(6))
 assert(i>=0,bench.labels+' / '+m.name)
 grab(mid(bin(i)))
 const p=mid(m)
 hand(p,true)
 assert(bench.message().startsWith('Relâche'),bench.message())
 hand(p,false)
}
function tighten(reverse=false){
 const tool=table.getObjectByName('Tournevis à cliquet'),ring=table.getObjectByProperty('renderOrder',6)
 assert(ring.visible)
 const ax=new V(0,0,1).applyQuaternion(ring.getWorldQuaternion(new Q()))
 grab(tool.getWorldPosition(new V()))
 const dest=ring.getWorldPosition(new V()).addScaledVector(ax,.108)
 hand(dest,true)
 assert(bench.message().includes(reverse?'Tourne à gauche':'Tourne à droite'),bench.message())
 const rotate=t=>hand(dest,true,new Q().setFromAxisAngle(ax,reverse?-t:t))
 for(let j=0;j<5;j++)rotate(.1*j)
 assert(bench.message().startsWith('0 %'))
 for(let k=0;k<4&&bench.pending;k++){
  for(let j=0;j<=9&&bench.pending;j++)rotate(-j*.104)
  for(let j=9;j>=0&&bench.pending;j--)rotate(-j*.104)
 }
 hand(dest,false)
 assert(!bench.pending,bench.message())
}
for(const [i,[label,,,parts]] of plans.entries()){
 bench.load(i,'guide');tick()
 if(i===0){
  const bad=mid(bin(0))
  grab(bad);drop(mid(table.getObjectByProperty('renderOrder',4)));assert.equal(db.counts[i],0)
  grab(mid(bin(1)));lost=true;tick();assert(!bench.busy);lost=false;tick();assert.equal(db.counts[i],0)
 }
 for(let j=0;j<parts.length;j++){
  active=j%2;insert()
  if(bench.pending){
   assert.equal(db.counts[i],j)
   if(bench.labels.length)insert()
   assert.equal(db.counts[i],j)
   active=1-active;tighten()
  }
  assert.equal(db.counts[i],j+1,label+' step '+j)
 }
 assert(db.won.includes(i));tick()
 console.log(label,db.counts[i])
}
assert.equal(finish,plans.length)
assert.equal(saves,plans.reduce((n,p)=>n+p[3].length,0))
console.log('OK',ticks,saves)
bench.load(-1,'free');tick()
const aim=(x,y,z)=>table.localToWorld(new V(x,y,z))
grab(mid(bin(0)));drop(aim(0,.1,-.486))
assert.equal(db.slots[0][0]?.t,'base')
grab(mid(bin(1)));drop(aim(.076,.107,-.5))
assert.equal(db.slots[0][1]?.t,'axle')
bench.change(1);tick();grab(mid(bin(0)));drop(aim(.072,.14,-.5))
assert(bench.pending);assert.equal(db.slots[0].length,2)
insert();tighten();assert.equal(db.slots[0].length,3)

const mounted=table.getObjectByName('Moteur')
grab(mid(mounted));drop(aim(-.3,.08,-.34))
assert.equal(db.slots[0].length,2)
bench.undo();assert.equal(db.slots[0].length,3)
db.slot=1;bench.load(-1,'free');bench.plates();tick()
assert(bench.filtered)
grab(mid(bin(0)));drop(aim(0,.1,-.486));tick()
assert.equal(db.slots[1][0].t,'p52')
const support=table.getObjectByName(defs.p52[0])
const joint=support.localToWorld(new V(.69,.345,.28))
bench.rotate();bench.shift();tick()
grab(mid(bin(2)));drop(joint)
assert(bench.pending,bench.message())
assert.equal(db.slots[1].length,1)
assert(bench.message().includes('écrou'))
insert()
assert.equal(db.slots[1].length,1)
insert()
assert.equal(db.slots[1].length,1)
tighten();tick()
assert.equal(db.slots[1].length,2)
const panel=table.getObjectByName(defs.p26[0])
assert(panel.getObjectByName(defs.screw[0]))
assert(panel.getObjectByName(defs.locknut[0]))
assert(Math.abs(db.slots[1][1].rz-Math.PI/2)<1e-6)
bench.zoom(.125);tick()
const at=panel.localToWorld(new V(0,0,.07))
hand(at,false);hand(at,true);hand(at,false)
assert(bench.pending&&bench.message().includes('Dévisser'),bench.message())
tighten(true);tick()
assert.equal(db.slots[1].length,1)
bench.undo();assert.equal(db.slots[1].length,2)
bench.redo();assert.equal(db.slots[1].length,1)
bench.plates()
for(let i=0;i<bench.pages&&!bench.labels.includes(defs.rope[0]);i++)bench.change(1)
tick()
const spool=()=>bin(bench.labels.indexOf(defs.rope[0]))
grab(mid(spool()));drop(aim(.01,.13,-.49));tick()
assert(bench.pending)
grab(mid(spool()));drop(aim(.08,.19,-.49));tick()
assert(!bench.pending)
assert(db.slots[1][1]?.len>.12)
console.log('VR : pose, écrou, serrage, dévissage, reprise et corde OK')
db.slot=2;db.slots[2]=structuredClone(plans[30][3])
bench.load(-1,'free');tick()
const stand=table.getObjectByName('Plateau tournant').children[0]
const bar=mid(stand.children[0])
hand(bar,false);hand(bar,true);hand(bar,false)
assert(!bench.busy&&!bench.pending&&bench.message().includes('vis'))
const head=stand.children[2].getWorldPosition(new V())
hand(head,false);hand(head,true);hand(head,false)
assert(bench.pending)
tighten(true)
assert.equal(db.slots[2].length,plans[30][3].length-2)
bench.dispose();assert(!scene.children.length)
console.log('Sandbox OK')
