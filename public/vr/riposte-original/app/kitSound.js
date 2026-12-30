import {fetchWithLimit} from './request.js'
import {decode} from './mp3.js'
import {soundBus} from './music.js'
// Stereo acoustic hits, two real velocity layers, with 100 ms between takes.
// Big Rusty Drums / Karoryfer Samples, Audizer mix (CC0). See batterie-licence.txt.
let clips,loading
const lengths=[.6,1,1.2,1.6,3.8]
export function primeKit(){
 if(loading)return loading
 loading=(async()=>{
   const wave=await decode(await fetchWithLimit('/vr/riposte-original/assets/batterie.mp3'),17400,soundBus().ctx)
   const ctx=typeof AudioBuffer==='function'?{createBuffer:(numberOfChannels,length,sampleRate)=>new AudioBuffer({numberOfChannels,length,sampleRate})}:soundBus().ctx
   let start=0
   clips=lengths.map(length=>[0,1].map(()=>{
    const buffer=ctx.createBuffer(wave.numberOfChannels,Math.round(length*wave.sampleRate),wave.sampleRate)
    const from=Math.round(start*wave.sampleRate)
    for(let ch=0;ch<wave.numberOfChannels;ch++)buffer.copyToChannel(wave.getChannelData(ch).subarray(from,from+buffer.length),ch)
    start+=length+.1
    return buffer
   }))
   return true
 })().catch(()=>{loading=null;return false})
 return loading
}
export function strike(i,velocity=1,delay=0,target,soft=velocity<.8){
 const {ctx,master}=soundBus()
 if(!ctx||!master)return
 if(!clips){
  if(!target)primeKit().then(ok=>{if(ok)strike(i,velocity)})
  return
 }
 const node=ctx.createBufferSource(),vol=ctx.createGain()
 node.buffer=clips[i][soft?0:1]
 vol.gain.value=velocity*[.72,.83,1,.73,.72][i]
 node.connect(vol).connect(target||master)
 node.start(ctx.currentTime+Math.max(0,delay))
 return vol
}
export function audition(data,i,velocity=1){
 const {ctx,master}=soundBus()
 const samples=data?.takes?.[i]
 if(!samples||!ctx)return strike(i,velocity)
 const src=ctx.createBufferSource(),vol=ctx.createGain()
 src.buffer=ctx.createBuffer(1,samples.length,data.buffer.sampleRate)
 src.buffer.copyToChannel(samples,0)
 vol.gain.value=velocity*.92
 src.connect(vol).connect(master);src.start()
}
