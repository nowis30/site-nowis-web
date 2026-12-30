import {detect} from '../lib/tempo.mjs'
import {tracks} from '../lib/rhythm.mjs'
import sheets from '../lib/scores.json' with {type:'json'}
import radio132 from '../lib/radio132.json' with {type:'json'}
import album05 from '../lib/album05.json' with {type:'json'}
import {soundBus} from './music.js'
import {fetchWithLimit} from './request.js'
import {download,clearPartial} from './download.js'
import {decode} from './mp3.js'
let current,loading
export function cached(id){return current?.id===id?current:null}
export async function loadAudio(id,onStatus=()=>{}){
 if(cached(id))return current
 if(loading?.id===id)return loading.promise
 const t=tracks[id],index=id-3,duration=sheets[index][0]
 const job={id}
 current=null
 loading=job
 const active=()=>loading===job
 job.promise=(async()=>{
  const sources=[]
  if(index===4)sources.push('album')
  if(t.mobile)sources.push('/vr/riposte-media'+t.mobile)
  sources.push('blocks','/vr/riposte-media/api/piste?id='+index+'&source=radio')
  let problem='La piste n’a pas pu être chargée. Réessaie dans un instant.'
  for(const source of sources){
   if(!active())break
   let bytes,buffer
   const blocks=source==='album'||source==='blocks'
   const report=p=>{if(active())onStatus('Chargement · '+p+' %')}
   try{
    onStatus(source===sources[0]?'Chargement du morceau…':'Essai avec la copie de secours…')
    bytes=blocks?await download(index,source==='album',report,active):await fetchWithLimit(source,{},24000)
   }catch{continue}
   if(!active())break
   try{
    onStatus('Préparation du son…')
    buffer=await decode(bytes,duration,soundBus().ctx,t.mobile||duration>280000?32000:44100)
   }catch{problem='Lecture MP3 bloquée ou incomplète. Ouvre le jeu dans Chrome ou Safari puis réessaie.';continue}
   if(!active())break
   let grid
   try{grid=index===4?album05:t.mobile==='/audio/radio-132.mp3'?radio132:detect(buffer.getChannelData(0),buffer.sampleRate)}
   catch{problem='Le rythme de ce fichier est illisible. Réessaie le chargement.';continue}
   clearPartial()
   current={id,buffer,grid}
   return current
  }
  if(!active())throw new Error('Morceau changé.')
  throw new Error(problem)
 })()
 try{return await job.promise}finally{if(job===loading)loading=null}
}
