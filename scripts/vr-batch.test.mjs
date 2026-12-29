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

const imports=JSON.parse(readFileSync(new URL('../src/lib/cinema-imports.json',import.meta.url)))
const listed=({name,mib})=>({name,size:Math.round(mib*1048576)})
test('Numéro suivi d’une espace, sans confondre le nombre dans un titre',()=>{
  const examples=['12 marraine','1 de-la-guitare-a-lia','15 pardon-mman','17 je-vais-taimer-pour-toujours (1)','47 ans plus tard (1)','17 août 2025']
  const plan=prepareBatch(videos,[examples.map(n=>file(n))],new Set())
  assert.equal(plan.groups.size,6)
  assert.ok(plan.groups.has('ZVlARuYnYuA'))
  assert.ok(plan.groups.has('ZHUz7QiEAig'))
  assert.equal(plan.unknown.length,0)
})
test('Les ajouts sont limités aux exports autorisés, avec une seule copie par chanson',async()=>{
  const ids=new Set(videos.map(v=>v.id))
  for(const v of imports){
    assert.match(v.id,/^[\w-]{11}$/)
    assert.ok(!ids.has(v.id))
    assert.ok(v.matches.every(id=>videos.some(w=>w.id===id)))
    ids.add(v.id)
  }
  const list=imports.flatMap(song=>song.files.map(listed))
  const other=[file('Événement privé'),{...list[0],size:list[0].size+200000}]
  assert.equal(prepareBatch(videos,[[list[0]]],new Set()).groups.size,0)
  const plan=prepareBatch(videos,[list,other],new Set(),imports)
  assert.deepEqual(plan.unknown.map(r=>r.file),other)
  assert.equal(plan.groups.size,imports.length)
  const online=new Set()
  for(const {video,rows} of plan.groups.values()){
    const inspect=f=>({pixels:f.size,duration:rows[0].seconds||175})
    const {choice}=await bestCopy(rows,inspect,2**32)
    assert.equal(choice.file.size,Math.max(...rows.map(r=>r.file.size)))
    assert.equal(!!choice.standalone,!choice.extra.matches.length)
    online.add((choice.standalone||video).id)
  }
  assert.equal(prepareBatch(videos,[list],online,imports).groups.size,0)
})
test('Un nom alternatif requiert aussi la bonne durée, sinon le clip autorisé garde son nom',async()=>{
  const alt=imports.find(v=>v.matches.length)
  const {rows}=prepareBatch(videos,[[listed(alt.files[0])]],new Set(),imports).groups.get(alt.matches[0])
  const check=duration=>bestCopy(rows,()=>({pixels:720,duration}),2**32)
  assert.equal((await check(rows[0].seconds+12)).choice.standalone.id,alt.id)
  assert.equal((await check(NaN)).choice,undefined)
  assert.equal((await check(rows[0].seconds)).choice.standalone,undefined)
})
