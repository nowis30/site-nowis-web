import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {prepareBatch,bestCopy} from '../public/vr/batch.mjs'
import {collection} from '../public/vr/library.mjs'
const {videos}=JSON.parse(readFileSync(new URL('../public/vr/clips.json',import.meta.url)))
const file=(name,size=6500)=>({name:name+'.mp4',size})
const a={id:'-El6UiSA9PI',title:'Mon cœur bat québécois',duration:'3:45'}
const b={...a,id:'4cXvrayuK8M'}
test('Tous les identifiants restants peuvent être traités, reprise sans doublon',()=>{
  const online=new Set(videos.slice(0,45).map(v=>v.id))
  const files=videos.map(v=>file('['+v.id+']'))
  const {groups,unknown}=prepareBatch(videos,[files.slice(0,80),files.slice(80)],online)
  assert.equal(groups.size,videos.length-45)
  assert.equal(unknown.length,0)
  for(const id of groups.keys())online.add(id)
  assert.equal(prepareBatch(videos,[files,files],online).groups.size,0)
})
test('Copies Windows, ligatures et suffixes reconnus dans les deux dossiers',async()=>{
  const files=[file('02 - Nowis Morin - Mon coeur bat quebecois (1)'),file('Mon cœur bat québécois 1080p'),file('Mon cœur bat québécois - soiree privee')]
  const {groups,unknown}=prepareBatch([a],[files.slice(0,1),files.slice(1)],new Set())
  assert.equal(unknown.length,1)
  const {choice}=await bestCopy(groups.get(a.id).rows,async f=>({duration:225,pixels:f===files[1]?1080:720}),10000)
  assert.equal(choice.file,files[1])
})
test('Un seul titre sans identifiant ne doit pas être publié sous deux noms',()=>{
  const list=[[file(a.title)],[file(a.title+' (1)')]]
  assert.equal(prepareBatch([a,b],list,new Set()).groups.size,1)
  assert.equal(prepareBatch([a,b],list,new Set([a.id])).groups.size,0)
  assert.equal(prepareBatch([a,b],[[file(a.id),file(b.id)]],new Set()).groups.size,2)
  assert.equal(prepareBatch([a,{...b,duration:'5:10'}],list,new Set()).groups.size,0)
})
test('Titres courts, fichiers illisibles, hors taille et durées incompatibles',async()=>{
  const v={...a,title:'Seul'}
  const {groups}=prepareBatch([v],[[file('Seul'),file('Seul (1)',9000)]],new Set())
  const rows=groups.get(a.id).rows
  assert.equal((await bestCopy(rows,async()=>({duration:225,pixels:1}),7000)).choice.file.size,6500)
  assert.equal((await bestCopy(rows,async()=>({duration:232,pixels:1}),7000)).choice,undefined)
  assert.equal((await bestCopy(rows,async()=>{throw Error()},7000)).choice,undefined)
})
test('La vidéothèque ne montre que les films internes ou confirmés en ligne',()=>{
  const catalog=collection([a,b],[a.id,'unknown'],[{title:'Test',video:'/vr/film/1.mp4'}])
  assert.equal(catalog.length,2)
  assert.equal(catalog[0].video,'/api/vr/cinema?id='+a.id)
  assert.equal(catalog[1].video,'/vr/film/1.mp4')
  for(const f of ['index.html','club.js','studio.js','room.js','library.mjs','import.html']){
    assert.doesNotMatch(readFileSync(new URL('../public/vr/'+f,import.meta.url),'utf8'),/youtube|youtu\.be|ytimg|<iframe/i)
  }
})
