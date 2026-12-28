import assert from 'node:assert/strict'
import {Vector3 as V,Quaternion as Q,Group,Scene,Euler} from '../public/jeux/mecafab/three.js'
import {handIndex,fit} from '../public/jeux/mecafab/hand-fit.js'
import {sample} from '../public/jeux/mecafab/bench-tools.js'
import {workbench} from '../public/jeux/mecafab/bench.js'
import {touchPlot} from '../public/jeux/mecafab/world-touch.js'
import {grips} from '../public/jeux/mecafab/grip.js'
import {plans} from '../public/jeux/mecafab/parts.js'

const close=(a,b)=>assert(a.distanceTo(b)<.000001,JSON.stringify([a,b]))
const angle=(a,b)=>assert(a.angleTo(b)<.000001)
const sources=['left','right'].map((handedness,i)=>({handedness,gripSpace:{i},gamepad:{buttons:[{},{value:0}]}}))
assert.deepEqual(sources.slice().reverse().map(handIndex),[1,0])
const poses=sources.map((_,i)=>({position:new V(i?.18:-.15,1.1,-.35),orientation:new Q().setFromEuler(new Euler(.2,i?.84:-.6,-.31))}))
let viewer={position:new V(.08,1.47,-.13),orientation:new Q().setFromAxisAngle(new V(0,1,0),.72)}
const space={},frame={getPose:({i})=>({transform:poses[i]}),getViewerPose:()=>({transform:viewer})}
const scene=new Scene(),db={slot:0,slots:[[],[],[]],counts:plans.map(()=>0)}
const bench=workbench(scene,{db,redraw(){},save(){throw Error('unexpected edit')}})
const tick=(recenter=false)=>{bench.update(sources,frame,space,.014,recenter,0,true,true); scene.updateMatrixWorld(true)}
const fitted=i=>sample(sources[i],frame,space,false)
const verify=(parent,i)=>{
 const g=parent.getObjectByName(i?'Main droite':'Main gauche')
 const s=fitted(i)
 close(g.getWorldPosition(new V()),s.p)
 angle(g.getWorldQuaternion(new Q()),s.q)
 // Palm surface is 26 mm outside the centre of the grip, no wrist offset.
 const mitt=g.getObjectByName('Gant de manette')
 const palm=mitt.localToWorld(new V(0,0,.061))
 close(palm,new V(i?.026:-.026,0,0).applyQuaternion(s.q).add(s.p))
}
bench.load(-1,'free');tick()
for(const i of [0,1]){close(fitted(i).p,poses[i].position);angle(fitted(i).q,poses[i].orientation);verify(bench.frame,i)}
fit.change(0,0,-12);fit.change(0,1,5);fit.change(0,2,17);fit.change(0,3,9)
close(fitted(0).p,new V(-.012,.005,.017).applyQuaternion(poses[0].orientation).add(poses[0].position))
angle(fitted(0).q,poses[0].orientation.clone().multiply(new Q().setFromAxisAngle(new V(1,0,0),Math.PI/20)))
close(fitted(1).p,poses[1].position)
fit.change(2,2,5);fit.change(1,4,10);fit.change(1,5,7)
const saved=JSON.parse(JSON.stringify(fit.snapshot()))
fit.change(2,-1,0);close(fitted(0).p,poses[0].position)
fit.restore(saved);assert.deepEqual(fit.snapshot(),saved)
tick()
for(const i of [0,1])verify(bench.frame,i)
viewer={position:new V(-.3,1.55,.34),orientation:new Q().setFromAxisAngle(new V(0,1,0),-1.8)}
tick(true);for(const i of [0,1])verify(bench.frame,i)
const table=bench.frame.getObjectByName('Établi')
const bin=table.children.find(m=>m.name.startsWith('Bac 1 ·'))
const at=bin.localToWorld(bin.geometry.boundingBox.getCenter(new V()))
poses[0].position.copy(at).sub(new V(-.012,.005,.022).applyQuaternion(poses[0].orientation))
tick();sources[0].gamepad.buttons[1].value=1;tick()
assert(!bench.busy)
const play=()=>bench.update(sources,frame,space,.014,false,0,true)
play();assert(!bench.busy)
sources[0].gamepad.buttons[1].value=0;play()
sources[0].gamepad.buttons[1].value=1;play();assert(bench.busy)
const part=table.children.find(m=>m.name.startsWith('En main'))
close(part.localToWorld(part.geometry.boundingBox.getCenter(new V())),at)
bench.dispose()
const map=new Group();scene.add(map)
const touch=touchPlot(scene,{mode:'move',t:0,c:0,r:0,items:new Map()},map,()=>{},()=>{})
touch.toggle();touch.update(sources,frame,space,false,true)
for(const i of [0,1])verify(touch.root,i)
touch.dispose()
const seat=new Group(),mount=new Group(),wheel=new Group()
seat.add(mount);mount.position.set(0,-.377,-.431);mount.add(wheel)
const controls=grips(seat,mount,wheel,false,()=>{})
poses[0].position.set(-.166,-.377,-.431).sub(new V(-.012,.005,.022).applyQuaternion(poses[0].orientation))
assert.equal(controls.read(sources,frame,space,.014,{},0).n,1)
const glove=seat.getObjectByName('Gant gauche')
close(glove.position,fitted(0).p);angle(glove.quaternion,fitted(0).q)
fit.restore([[Infinity,NaN,999,999],null])
assert.deepEqual(fit.snapshot(),[[0,0,100,90,0,0],[0,0,0,0,0,0]])
fit.restore()
console.log('Manettes · position, angles, deux mains, recentrage, réglages, prise, terrain et conduite OK')
