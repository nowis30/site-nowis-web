import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../public/jeux/mecafab/three.js'
import {studio} from '../public/vr/studio.js'
import {setImmediate as nextFrame} from 'node:timers/promises'

let piste
globalThis.Audio=class {
  constructor(src){piste=this;this.src=src;this.currentTime=0;this.duration=161.56;this.paused=true}
  async play(){this.paused=false;this.onplaying?.()}
  pause(){this.paused=true}
  removeAttribute(){this.src=''}
  load(){}
}
globalThis.window={}
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},roundRect(){},fill(){},fillText(){}
})})}
test('Projection dans le salon, commandes, retour et fermeture anticipée',async()=>{
  const rig=new T.Group(),screen={visible:true},salle={visible:true}
  let retour=0,accueil=0
  const app=studio(T,rig,{local:[],videos:[]},()=>{retour++;app.close()},()=>{accueil++;app.close()},()=>{},screen,null,salle)
  const initial=rig.children.length
  const ouvrir=()=>app.web({scene:'lutins'})
  ouvrir()
  assert.equal(piste.src,'/vr/lutins/chanson.mp3')
  assert.ok(!salle.visible&&!screen.visible&&app.busy)
  await import('../public/vr/lutins/scene.js')
  await nextFrame()
  assert.equal(piste.paused,false)
  const actions=new Map()
  rig.traverse(o=>{if(o.userData.action&&o.material?.userData.etiquette)actions.set(o.material.userData.etiquette[0],o.userData.action)})
  for(const t of [0,11,18,23,32,51,56,62,75,97,111,119,139,150,160]){
    piste.currentTime=t
    app.tick(t*1000,[])
    rig.updateMatrixWorld(true)
    rig.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  }
  actions.get('− 15 s')()
  assert.equal(piste.currentTime,145)
  actions.get('+ 15 s')()
  assert.equal(piste.currentTime,160)
  app.suspend()
  assert.ok(piste.paused)
  actions.get('Lecture / Pause')()
  assert.ok(!piste.paused)
  piste.onended()
  assert.ok(piste.paused&&!piste.src)
  assert.equal(retour,1)
  assert.ok(screen.visible&&salle.visible&&!app.busy)
  assert.equal(rig.children.length,initial)
  ouvrir()
  app.close()
  await nextFrame()
  assert.ok(!piste.src&&piste.paused)
  assert.equal(rig.children.length,initial)
  ouvrir()
  await nextFrame()
  let salon
  rig.traverse(o=>{if(o.material?.userData.etiquette?.[0]==='Salon 3D')salon=o.userData.action})
  salon()
  assert.equal(accueil,1)
  assert.ok(!app.busy&&salle.visible&&piste.paused)
  app.dispose()
})
