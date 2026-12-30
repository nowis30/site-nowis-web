// Keep timestamps and power from the published chart.
// Estimate only the subtypes lost in its tom and crash/ride categories.
// Two hands: never require three notes at once or in a 60 ms burst.
// Prefer the pulse (kick/snare) and stronger accents; discarded notes remain
// in the original accompaniment, but are not targets or scoring misses.
export const simultaneousWindow=60
function accentWeight(n){return (n.power??0)+([3,12,14,6,8,6,6,3][n.lane]??0)}
export function twoHandChart(notes){
 const kept=[]
 for(const n of notes){
  kept.push(n)
  const i=kept.length-3
  if(i<0||n.t-kept[i].t>=simultaneousWindow)continue
  let weakest=i
  for(let j=i+1;j<kept.length;j++)if(accentWeight(kept[j])<=accentWeight(kept[weakest]))weakest=j
  kept.splice(weakest,1)
 }
 return kept
}
function tomLane(buffer,at){
 // Compare the attack to the spectrum immediately before it. The mix can
 // include bass or guitars, so prefer the middle voice on weak evidence.
 const rate=buffer.sampleRate,a=buffer.getChannelData(0),b=buffer.getChannelData(buffer.numberOfChannels-1)
 const center=Math.round(at*rate/1000),n=Math.round(rate*.093)
 const window=new Float32Array(n)
 for(let j=0;j<n;j++)window[j]=.5-.5*Math.cos(2*Math.PI*j/n)
 function energy(hz,start){
  const k=2*Math.cos(2*Math.PI*hz/rate)
  let x=0,y=0
  for(let j=0;j<n;j++){
   const i=start+j
   const z=((a[i]||0)+(b[i]||0))*window[j]+k*x-y
   y=x;x=z
  }
  return x*x+y*y-k*x*y
 }
 let hz=0,best=0,total=0
 for(let f=48;f<=216;f+=6){
  const attack=energy(f,center)-energy(f,center-n)
  if(attack<=0)continue
  total+=attack
  if(attack>best){best=attack;hz=f}
 }
 if(best<total*.12||!hz)return 3
 return hz<=90?6:hz>=144?5:3
}

function cymbalLane(buffer,n,nearby){
 // A short bright ping and repeated timekeeping favor ride. A crash
 // typically has a broad wash after the initial transient.
 const a=buffer.getChannelData(0),rate=buffer.sampleRate
 const at=Math.floor(n.t*rate/1000)
 function treble(from,to){
  const start=at+Math.floor(rate*from),end=at+Math.floor(rate*to)
  let sum=0
  for(let i=Math.max(1,start);i<Math.min(end,a.length);i++){
   const diff=a[i]-a[i-1]
   sum+=diff*diff
  }
  return sum/(end-start)
 }
 const bed=treble(-.045,-.005)
 const ping=treble(0,.038)-bed,tail=Math.max(0,treble(.06,.15)-bed)
 return (nearby&&n.power<14)||(ping>1e-6&&ping>tail*3.5&&n.power<13)?7:4
}
export function questChart(chart,buffer){
 const voices=new Map(),cymbals=chart.part.filter(n=>n.lane===4)
 let ci=0
 const part=chart.part.map(n=>{
  let lane=n.lane
  if(!buffer){
   // The three in-game backing tracks are synthesized. Arrange their
   // existing fills high to low, with ride on alternating four-bar phrases.
   const step=Math.round(n.t*4/chart.beat)
   if(lane===3)lane=step%16===12?5:step%16===15?6:3
   if(lane===0&&Math.floor(step/64)%2===1)lane=7
  }else if(lane===3){
   lane=tomLane(buffer,n.t)
  }else if(lane===4){
   const limit=Math.min(850,chart.beat*1.4)
   const near=n.t-cymbals[ci-1]?.t<limit||cymbals[ci+1]?.t-n.t<limit
   lane=cymbalLane(buffer,n,near);ci++
  }
  const mapped={...n,lane}
  voices.set(n,mapped)
  return mapped
 })
 return {...chart,part,notes:twoHandChart(chart.notes.map(n=>voices.get(n)))}
}
