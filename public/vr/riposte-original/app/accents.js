// The original song is always the sound source. Briefly bring forward the
// matching frequency bands of the recording, never replay a delayed attack.
const bands=[
 [[8300,.82,5]],                         // closed hat
 [[205,1.45,3.8],[2600,.94,4.5]],       // snare shell and wires
 [[72,.96,5.6],[2700,1.6,1.6]],         // kick and beater
 [[137,1.28,5],[740,1.6,1.7]],          // tom
 [[5750,.68,4.4]]                        // crash / ride
]
export function originalKit(ctx,src,fx,zero){
 let head=src
 const strips=bands.map(group=>group.map(([frequency,Q,boost])=>{
   const f=ctx.createBiquadFilter()
   f.type='peaking';f.frequency.value=frequency;f.Q.value=Q
   head.connect(f);head=f
   return [f.gain,boost]
 }))
 head.connect(fx)
 return n=>{
   const now=ctx.currentTime,when=zero+n.t/1000
   const duration=[.09,.15,.18,.22,.38][n.lane]
   const at=Math.max(now,when-.006)
   const strength=Math.max(.15,Math.min(1,1-(at-when)/duration))
   for(const [g,db] of strips[n.lane]){
     g.cancelScheduledValues(at)
     g.setTargetAtTime(db*strength,at,.002)
     g.setTargetAtTime(0,at+.022,duration*.24)
   }
 }
}
// Use the output clock (including device latency) rather than integrating
// screen refresh intervals. Ignore stale/zero timestamps during audio startup.
export function playbackClock(ctx,zero){
 let previous=-Infinity
 return ()=>{
   const pos=ctx.getOutputTimestamp?.()
   const now=performance.now()
   const out=pos?.contextTime+(now-pos?.performanceTime)/1000
   const latency=(ctx.outputLatency||0)+(ctx.baseLatency||0)
   const audible=pos?.contextTime>0&&now-pos.performanceTime<250&&out<=ctx.currentTime+.02&&ctx.currentTime-out<.6?out:ctx.currentTime-Math.min(.4,latency)
   previous=Math.max(previous,(audible-zero)*1000)
   return previous
 }
}
