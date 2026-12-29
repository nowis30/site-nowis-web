import {test} from 'node:test'
import assert from 'node:assert/strict'
import {findVideo,groupFiles} from '../public/vr/match.mjs'
const a={title:'Où es-tu, mon âme sœur ?',id:'-YX900_5v2q'},b={title:'Joue encore, Yvon',id:'hkE_O3JqJs0'}
test('Accents, casse, numéro de piste et copie Windows',()=>{
  assert.equal(findVideo('08 - OU ES-TU mon âme sœur (1).MP4',[a]),a.id)
  assert.equal(findVideo('Autre nom [hkE_O3JqJs0].mp4',[b]),b.id)
  assert.equal(findVideo('Autre nom [HKE_O3JqJs0].mp4',[b]),'')
})
test('Pas de choix automatique entre deux titres identiques ou deux identifiants',()=>{
  assert.equal(findVideo(a.title+'.mp4',[a,{...a,id:b.id}]),'')
  assert.equal(findVideo(a.id+b.id+'.mp4',[a,b]),'')
  assert.equal(findVideo('Où es-tu.mp4',[a]),'')
})
test('Les deux dossiers conservent leurs versions. Pas de fichiers audio ou de photos',()=>{
  const f=name=>({name})
  const {other,groups}=groupFiles([[f('Joue encore Yvon.mp4'),f('perso.jpg')],[f(b.title+'.mp4'),f('perso.mp4'),f('audio.mp3')]], [a,b])
  assert.deepEqual(groups.get(b.id).map(r=>r.source),[0,1])
  assert.equal(other.length,1)
  assert.equal(other[0].file.name,'perso.mp4')
})
