import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as nextFrame } from 'node:timers/promises'
import * as T from '../public/jeux/mecafab/three.js'
import { studio } from '../public/vr/studio.js'
import { readFileSync } from 'node:fs'

let piste, image
globalThis.Audio=class {
  constructor(src){piste=this;this.src=src;this.currentTime=0;this.duration=233.24;this.paused=true}
  async play(){this.paused=false;this.onplaying?.()}
  pause(){this.paused=true}
  removeAttribute(){this.src=''}
  load(){}
}
globalThis.Image=class {async decode(){image=this.src}}
globalThis.window={}
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},roundRect(){},fill(){},fillText(){}
})})}
test('Ramasse partage la scène du lecteur et garde la session du salon VR',async()=>{
  const rig=new T.Group(),screen={visible:true},salle={visible:true}
  const app=studio(T,rig,{local:[],videos:[]},()=>app.close(),()=>app.close(),()=>{},screen,null,salle)
  const count=rig.children.length
  const ouvrir=()=>app.web({scene:'ramasse'})
  ouvrir()
  await import('../public/vr/ramasse/scene.js')
  await nextFrame()
  assert.equal(piste.src,'/vr/ramasse/chanson.mp3')
  assert.equal(image,'/vr/ramasse/appartement.png')
  const html=readFileSync('public/ramasse-360.html','utf8')
  for(const asset of [image,piste.src])assert.ok(html.includes(asset))
  assert.ok(!screen.visible&&!salle.visible&&app.busy&&!piste.paused)
  const actions=new Map()
  let panorama
  rig.traverseVisible(o=>{
    if(o.userData.action&&o.material?.userData.etiquette)actions.set(o.material.userData.etiquette[0],o.userData.action)
    if(o.geometry?.parameters?.radius===18)panorama=o
  })
  assert.ok(panorama?.material.map)
  for(const t of [0,5,18,41,66,85,100,125,145,151,166,196,218,231]){
    piste.currentTime=t
    app.tick(t*1000,[])
    rig.updateMatrixWorld(true)
    rig.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  }
  actions.get('+ 15 s')()
  assert.equal(piste.currentTime,233.24)
  app.suspend()
  assert.ok(piste.paused)
  actions.get('Lecture / Pause')()
  assert.ok(!piste.paused)
  piste.onended()
  assert.ok(!piste.src&&piste.paused&&screen.visible&&salle.visible&&!app.busy)
  assert.equal(rig.children.length,count)
  ouvrir()
  app.close()
  await nextFrame()
  assert.ok(piste.paused&&!piste.src)
  assert.equal(rig.children.length,count)
  app.dispose()
})
