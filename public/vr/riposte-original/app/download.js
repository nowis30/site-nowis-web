import {blockSize,maximum} from '../lib/blocks.mjs'
// Keep unfinished blocks for one selection. Its local and remote encodings
// can have different sizes and must never be spliced together.
const partial=new Map()
let selection
export function clearPartial(){partial.clear();selection=undefined}
export async function download(id,local,report=()=>{},active=()=>true){
 const key=id+'-'+local
 if(selection!==id){clearPartial();selection=id}
 const state=partial.get(key)||{seen:new Set(),loaded:0}
 partial.set(key,state)
 let stopped=false
 const check=()=>{if(stopped||!active())throw new Error('Morceau changé.')}
 async function load(part){
  if(state.seen.has(part))return
  for(let attempt=0;attempt<3;attempt++){
   check()
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),part===0?16000:10000)
   try{
    const url=local?'/vr/riposte-media/audio/album-05/'+part+'.json':'/vr/riposte-media/api/segment?id='+id+'&part='+part
    const r=await fetch(url,{signal:ctrl.signal,cache:attempt?'reload':'default'})
    if(!r.ok)throw new Error('HTTP '+r.status)
    const data=await r.json()
    check()
    if(data.id!==id||data.part!==part||!Number.isSafeInteger(data.total)||data.total<1024||data.total>maximum||
       state.bytes&&state.bytes.length!==data.total||typeof data.audio!=='string'||data.audio.length>4*blockSize/3)throw new Error('Bloc invalide')
    const text=atob(data.audio)
    if(text.length!==Math.min(blockSize,data.total-part*blockSize))throw new Error('Bloc incomplet')
    state.bytes??=new Uint8Array(data.total)
    const start=part*blockSize
    for(let i=0;i<text.length;i++)state.bytes[start+i]=text.charCodeAt(i)
    state.seen.add(part);state.loaded+=text.length
    report(Math.floor(100*state.loaded/data.total))
    return
   }catch(e){
    if(attempt===2)throw e
    check()
    await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)))
   }finally{clearTimeout(timer)}
  }
 }
 try{
  await load(0)
  let next=1
  const count=Math.ceil(state.bytes.length/blockSize)
  async function worker(){while(next<count){check();await load(next++)}}
  await Promise.all([worker(),worker(),worker()])
  check()
  if(state.loaded!==state.bytes.length)throw new Error('Fichier incomplet')
  if(partial.get(key)===state)clearPartial()
  return state.bytes.buffer
 }finally{stopped=true}
}
