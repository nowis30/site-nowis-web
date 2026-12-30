import scores from './scores.json' with {type:'json'}

// Per hit: elapsed 4 ms ticks (9 bits), instrument (3 bits), strength (4 bits).
// Value 7 advances the cursor through a rest without generating a note.
export function transcribed(id,duration){
 const sheet=scores[id-3]
 if(!sheet||Math.abs(sheet[0]-duration)>175)throw new Error('Cette version de la chanson ne correspond pas à la partition. Essaie une autre piste.')
 const bytes=atob(sheet[1]),events=[]
 let t=0
 for(let i=0;i<bytes.length;i+=2){
   const word=(bytes.charCodeAt(i)<<8)+bytes.charCodeAt(i+1)
   t+=(word>>7)*4
   const lane=(word>>4)&7
   if(lane<5&&t+180<duration)events.push({t,lane,power:word&15})
 }
 if(!events.length)throw new Error('Aucune batterie reconnue sur cette piste. Essaie le mode Rythme.')
 return events
}
// The three in-game instrumentals are scored here. The sampler and targets
// read the very same events, including offbeats, fills and cymbal accents.
function arrangement({song,beat}){
 const events=[]
 const add=(step,lane,power)=>events.push({t:Math.round(step*beat/2),lane,power})
 for(let bar=0;bar<16;bar++){
  const b=bar*8,fill=bar%4===3
  for(let s=0;s<8;s++){
   if(bar===15&&s>=6){if(s===6){add(b+s,2,15);add(b+s,4,15)}continue}
   if(fill&&s>=5){
    add(b+s,s===5?1:3,13)
    if(s===5||s===7)add(b+s+.5,s===5?1:3,9)
    continue
   }
   if([[0,4,7],[0,3,4,6],[0,2,4,6]][song].includes(s))add(b+s,2,s===0?15:13)
   if(s===2||s===6)add(b+s,1,15)
   if(s===0&&bar%4===0)add(b,4,14)
   else if(s%2)add(b+s,0,s===3?11:9)
  }
 }
 return events
}
// Choose a maximum-weight subset. Never round a hit to a grid or change its lane.
function simplify(hits,gap,easy){
 const best=[0],back=[],use=[]
 let left=0
 hits.forEach(({lane,t,power},i)=>{
  while(left<i&&hits[left].t<=t-gap)left++
  const weight=(easy?[1,17,18,8,11]:[5,16,17,10,13])[lane]+power
  const take=weight+best[left]
  back.push(left);use.push(take>best[i]);best.push(Math.max(best[i],take))
 })
 const kept=[]
 for(let i=hits.length-1;i>=0;){
  if(use[i]){kept.push(hits[i]);i=back[i]-1}else i--
 }
 return kept.reverse()
}
export function partition(base){
 const {song,level,beat,duration}=base
 const part=song<3?arrangement(base):transcribed(song,duration)
 let notes=part
 if(level<2){
   notes=simplify(notes,Math.max(300,Math.min(385,Math.round(beat*.6))),false)
   if(level===0)notes=simplify(notes,Math.max(720,Math.round(beat*1.5)),true)
 }
 return {...base,drums:true,faithful:true,backing:base.notes,part,notes,window:[185,140,93][level]}
}
