import {fetchWithLimit} from './request.js'
import {decode} from './mp3.js'
import {soundBus} from './music.js'
import {strike} from './kitSound.js'

// Stereo recordings, medium and hard, followed by a 100 ms guard.
// CC0 Big Rusty: rack 18, rack 14, floor 22 and ride. Only loaded in VR.
const voices=[[3,1.8,.67],[5,1.6,.70],[6,2.3,.74],[7,4.2,.69]]
let loading,bank
export function primeVoices(){
 if(!loading)loading=(async()=>{
  const {ctx}=soundBus()
  const bytes=await fetchWithLimit('/vr/riposte-original/assets/toms-ride.mp3')
  const wave=await decode(bytes,20600,ctx)
  const layers=new Map()
  let pos=0
  for(const [lane,seconds,gain] of voices){
   const pair=[0,1].map(()=>{
    const start=Math.round(pos*wave.sampleRate)
    const sample=ctx.createBuffer(wave.numberOfChannels,Math.round(seconds*wave.sampleRate),wave.sampleRate)
    for(let i=0;i<wave.numberOfChannels;i++)
     sample.copyToChannel(wave.getChannelData(i).subarray(start,start+sample.length),i)
    pos+=seconds+.1
    return sample
   })
   layers.set(lane,{pair,gain})
  }
  bank=layers
 })().catch(()=>{loading=null;throw Error('Les toms et la ride n’ont pas chargé. Réessaie.')})
 return loading
}
export function strikeQuest(lane,velocity=1,delay=0,target,soft=velocity<.8){
 const hit=bank?.get(lane)
 if(!hit)return strike(lane,velocity,delay,target,soft)
 const {ctx,master}=soundBus()
 const node=ctx.createBufferSource(),vol=ctx.createGain()
 node.buffer=hit.pair[soft?0:1]
 vol.gain.value=velocity*hit.gain
 node.connect(vol).connect(target||master)
 node.start(ctx.currentTime+Math.max(0,delay))
 return vol
}
