import {originalKit,playbackClock} from './accents.js'
import {strike} from './kitSound.js'
import {cached} from './records.js'
import {soundBus} from './music.js'
const hz=m=>440*Math.pow(2,(m-69)/12)
// Schedule ahead in the audio context, independent of display refresh rate.
export function soundtrack(chart,ms,preview=false,playHit=strike){
 const {ctx,master,noise}=soundBus()
 if(!ctx||!master)return {stop(){},pump(){}}
 const zero=ctx.currentTime-ms/1000
 const clock=chart.faithful?playbackClock(ctx,zero):undefined
 const fx=ctx.createGain();fx.gain.value=chart.faithful?.76:chart.drums?.61:.84;fx.connect(master)
 const {track,song,beat,notes}=chart,unit=beat/2000
 if(track.src){
   const data=cached(song),src=ctx.createBufferSource()
   let stopped=false,accent
   if(data){
     src.buffer=data.buffer
     if(chart.faithful&&!preview)accent=originalKit(ctx,src,fx,zero)
     else src.connect(fx)
     src.start(ctx.currentTime+Math.max(0,-ms/1000),Math.max(ms/1000,0))
     for(let i=4;i>0;i--)if(ms< -beat*i){
       const t=ctx.currentTime+(-ms-beat*i)/1000
       osc(t,i===1?988:660,.11,.2)
     }
   }
   return {clock,accent,pump(){},stop(){if(!stopped){stopped=true;fx.gain.setTargetAtTime(0,ctx.currentTime,.012);if(data)src.stop(ctx.currentTime+.08);setTimeout(()=>fx.disconnect(),90)}}}
 }
 let hit=0
 const levels=new Map()
 const targets=new Set(notes)
 function accent(n){
   const vol=levels.get(n)
   if(!vol)return
   const at=Math.max(ctx.currentTime,zero+n.t/1000-.003)
   vol.gain.setTargetAtTime(vol.gain.value*1.75,at,.002)
 }
 const lanes=new Map((chart.backing||notes).map(n=>[n.index,n.lane]))
 let next=Math.max(-8,Math.ceil(ms/(beat/2))),ended=false
 function osc(t,f,length,volume,type='sine',to=0,attack=.006){
   const o=ctx.createOscillator(),a=ctx.createGain()
   o.type=type;o.frequency.setValueAtTime(f,t)
   if(to)o.frequency.exponentialRampToValueAtTime(to,t+length*.67)
   a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(volume,t+attack)
   a.gain.exponentialRampToValueAtTime(.0001,t+length)
   o.connect(a).connect(fx);o.start(t);o.stop(t+length+.02)
 }
 function snare(t,hat){
   const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),a=ctx.createGain()
   s.buffer=noise;f.type='highpass';f.frequency.value=hat?6500:1800
   a.gain.setValueAtTime(hat?.15:.27,t);a.gain.exponentialRampToValueAtTime(.0001,t+(hat?.057:.128))
   s.connect(f).connect(a).connect(fx);s.start(t)
   if(!hat)osc(t,205,.14,.19,'triangle',96)
 }
 function schedule(i,t){
   if(i<0){if(i%2===0)osc(t,i===-2?988:660,.11,.21,'sine');return}
   const bar=Math.floor(i/8),slot=i%8
   const bass=track.root+track.bass[bar]
   const kick=[[0,4,7],[0,3,4,6],[0,2,4,6]][song]
   if(!chart.drums){
   if(kick.includes(slot))osc(t,158,.26,.7,'sine',39)
   if(slot===2||slot===6)snare(t,false)
   if(slot%2)snare(t,true)
   if(bar%4===3&&slot===7)snare(t+unit/2,true)
   }
   if([[0,3,4,6],[0,1,3,4,7],[1,3,5,7]][song].includes(slot)){
     const f=hz(bass-12+(slot===7?7:0))
     osc(t,f,unit*1.8,.49,'sine');osc(t,f*2,unit,.15,'triangle')
   }
   const third=[-4,-2,3].includes(track.bass[bar])?4:3
   const chord=[0,third,7,10]
   if((song===1?[1,5,7]:[0,4]).includes(slot)){
     for(const n of chord)osc(t,hz(bass+n),song===1?.22:unit*5,.072,'triangle',0,song===1?.009:.06)
   }
   if(song===2||bar>=8&&slot%2)osc(t,hz(bass+chord[(slot+bar)%4]+12),unit*1.15,.08,'sine')
   const lane=lanes.get(i)
   if(lane!==undefined){
    const pitch=hz(track.root+[0,3,7,10][lane]+12)
    osc(t,pitch,unit*2,.41,song===1?'sine':'triangle')
    osc(t,pitch*2,unit*.75,.13,'sine')
    osc(t+unit*.75,pitch,unit,.06,'sine')
   }
 }
 return {
   clock,accent,
   pump(elapsed){
    const now=ctx.currentTime
    if(chart.faithful){
      elapsed=(now-zero)*1000
      while(hit<chart.part.length&&chart.part[hit].t<=elapsed+300){
       const n=chart.part[hit++],delay=(n.t-elapsed)/1000
       if(delay<-.025)continue
       const amp=preview||!targets.has(n)?.62:.48
       const vol=playHit(n.lane,amp*(.7+.3*n.power/15),delay,fx,n.power<12)
       if(vol)levels.set(n,vol)
      }
    }
    while(next<track.bass.length*8&&next*beat/2<=elapsed+165){
     const delay=(next*beat/2-elapsed)/1000
     if(delay>-.055)schedule(next,now+Math.max(0,delay))
     next++
    }
   },
   stop(){if(ended)return;ended=true;fx.gain.setTargetAtTime(0,ctx.currentTime,.012);setTimeout(()=>fx.disconnect(),80)}
 }
}
