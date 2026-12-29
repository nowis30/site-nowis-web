import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readSources,exactMatch,transfer} from '../public/vr/transfer.mjs'

test('Deux sources obligatoires, aucune lecture des dossiers voisins',async()=>{
  const file={name:'film.MP4',kind:'file',getFile:async()=>42}
  const dir={kind:'directory',async *values(){yield file;yield {name:'perso.txt',kind:'file'}}}
  const usb={getDirectoryHandle:async n=>{assert.equal(n,'vidéo');return dir}}
  const parent={getDirectoryHandle:async n=>({USB_16GB:usb,'vidéo':dir})[n]}
  assert.deepEqual(await readSources(parent,()=>false),[[42],[42]])
  await assert.rejects(readSources({},()=>false),/Aucun envoi/)
  await assert.rejects(readSources(parent,()=>true),{name:'AbortError'})
})
test('Les titres approximatifs et durées incohérentes restent à vérifier',()=>{
  const v={id:'-El6UiSA9PI',title:'Voilà le jour',duration:'5:03'}
  const f={name:'Voila le jour.mp4'}
  assert.ok(exactMatch(v,f,303.3))
  assert.ok(exactMatch(v,{name:v.id+'.mp4'},303.3))
  for(const t of [NaN,0,307,215])assert.ok(!exactMatch(v,f,t))
  assert.ok(!exactMatch(v,{name:'Voilà le jour copie.mp4'},303))
  assert.ok(!exactMatch({...v,title:'Jour'},{name:'jour.mp4'},303))
})
const MiB=1024**2
function harness(size) {
  const calls=[],writes=[],partSize=32*MiB
  const file={size,slice:(a,b)=>({size:Math.min(b,size)-a})}
  async function post(data){
    calls.push(data.action)
    return {uploadId:'upload',storageKey:'key',intent:'intent',partSize,
      urls:Array.from({length:Math.ceil(size/partSize)},(_,i)=>'part'+i)}
  }
  const run=send=>transfer('id',file,post,()=>{},async(url,blob)=>{writes.push([url,blob.size]);await send(url)},async()=>{})
  return {run,calls,writes}
}
test('Un film de 301 Mo reprend uniquement le bloc interrompu', async()=>{
  const {run,calls,writes}=harness(301*MiB)
  let failure=true
  await run(url=>{if(url==='part4'&&failure){failure=false;throw Error('réseau')}})
  assert.equal(writes.length,11)
  assert.equal(writes[4][0],writes[5][0])
  assert.equal(writes.at(-1)[1],13*MiB)
  assert.deepEqual(calls,['prepare','publish'])
})
test('4 Go en 128 blocs sans arrondi ou bloc vide',async()=>{
  const {run,writes}=harness(4096*MiB)
  await run(()=>{})
  assert.equal(writes.length,128)
  assert.ok(writes.every(([,size])=>size===32*MiB))
})
test('Un envoi incomplet ne publie rien',async()=>{
  const {run,writes,calls}=harness(270*MiB)
  await assert.rejects(run(()=>{throw Error('réseau')}))
  assert.equal(writes.length,4)
  assert.deepEqual(calls,['prepare','abort'])
})
