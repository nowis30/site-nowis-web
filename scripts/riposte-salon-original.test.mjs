import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../public/jeux/mecafab/three.js'
import {enterQuest,questChart,performanceMap} from '../public/vr/riposte-original/app/questStage.js'
import {makeChart,tracks} from '../public/vr/riposte-original/lib/rhythm.mjs'
import {performanceInfo,program} from '../public/vr/riposte-original/lib/program.mjs'
import {play} from '../public/vr/concert.js'

const context=new Proxy({}, {get(o,k){if(k in o)return o[k];if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>({addColorStop(){}});if(k==='measureText')return s=>({width:String(s).length*16});return ()=>{}}})
globalThis.document={createElement:()=>({getContext:()=>context})}

test('the Riposte entry loads only the original concert, not toy drums',()=>{
 const source=readFileSync(new URL('../public/vr/concert.js',import.meta.url),'utf8')
 assert.match(source,/riposte-original\/salon\.js/)
 assert.doesNotMatch(source,/pattern=|kit\.forEach/)
 assert.equal(program.length,tracks.length)
 let drawn=[];const k={alive:true,props:{},msg(){},trim(){},draw(fn){drawn=[];fn()},tag(p,text,x,y,z,w,h,bg,fn){drawn.push({text,fn})}}
 play(k)
 assert.ok(drawn.some(x=>x.text==='Entrer au concert'))
 assert.ok(drawn.some(x=>x.text==='Carreaux'))
 drawn.find(x=>x.text==='Carreaux').fn()
 assert.ok(drawn.some(x=>x.text==='Partition écrite'))
 assert.ok(drawn.some(x=>x.text==='Kick tambour'))
})

test('original acoustic stage has 8 instruments and uses the existing XR session; B returns to the salon',async()=>{
 const chart=questChart(makeChart({drums:true,song:0,level:2}))
 for(let i=2;i<chart.notes.length;i++)assert.ok(chart.notes[i].t-chart.notes[i-2].t>=60)
 const session=new EventTarget();session.visibilityState='visible';session.inputSources=[]
 let ended=0,rendered=0,returned=0,foveation=.35,disposed=0,loops=0
 session.end=()=>{ended++;return Promise.resolve()}
 const space=new EventTarget()
 const renderer={xr:{getReferenceSpace:()=>space,getFoveation:()=>foveation,setFoveation:n=>{foveation=n},setSession(){throw Error('Must not replace session')}},render(scene){rendered++;scene.updateMatrixWorld(true)},dispose(){disposed++},setAnimationLoop(){loops++}}
 const info=performanceInfo(0)
 let engine=await enterQuest(session,chart,false,6,{view:'tiles',kickMode:'stick',singer:info.singer,motion:performanceMap(chart),embedded:{renderer,onExit:()=>{returned++;engine.dispose()}}})
 assert.equal(engine.room.faces.length,8)
 assert.equal(engine.room.kickMode,'stick')
 const buttons=Array.from({length:6},()=>({value:0,pressed:false}))
 session.inputSources=[{handedness:'right',gamepad:{buttons},targetRaySpace:{}}]
 const frame={getViewerPose:()=>({transform:{position:new T.Vector3(),orientation:new T.Quaternion()}}),getPose:()=>null}
 engine.frame(100,frame)
 buttons[3].pressed=true;engine.frame(120,frame)
 assert.equal(engine.room.view,'staff')
 buttons[3].pressed=false;engine.frame(140,frame)
 buttons[5].pressed=true;engine.frame(160,frame)
 assert.equal(returned,1);assert.equal(ended,0);assert.equal(disposed,0);assert.equal(loops,0);assert.equal(foveation,.35);assert.ok(rendered>=3)
})
