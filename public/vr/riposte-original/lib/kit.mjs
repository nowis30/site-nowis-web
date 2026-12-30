// Drum cues use the same measured pulses on every device. A bar is four pulses.
export function drumChart(base,{seed,grid}){
 const {level,beat,duration}=base
 const pulses=grid?.beats??Array.from({length:64},(_,i)=>Math.round(i*beat))
 const notes=[]
 let x=seed>>>0
 function pick(n){x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x*n/4294967296)}
 const tolerance=[175,132,93][level]
 function put(t,lane,kind='beat',end=0){notes.push({t,lane,kind,end})}
 const kick=2,snare=1,tom=3,hat=0,crash=4
 for(let start=0;start<pulses.length;start+=4){
   const bar=start/4,remaining=pulses.length-start,fill=bar%4===3,solo=bar%8===5
   const pattern=pick(3),last=remaining<=4
   for(let i=0;i<Math.min(4,remaining);i++){
     const t=pulses[start+i],next=pulses[start+i+1],gap=next-t
     const half=Math.round((next+t)/2),off=level>0&&gap>=4*tolerance+4
     if(start+i===pulses.length-1){put(t,crash,'crash');continue}
     if(solo){
       put(t,-1,'solo')
       if(level===2&&off&&i%2===0)put(half,-1,'solo')
       continue
     }
     if(fill&&remaining>=4){
       if(i===0){
         const end=pulses[start+2]-Math.min(145,Math.round(beat*.21))
         put(t,pattern===1?tom:snare,'roll',end)
       }
       if(i===2){
         put(t,tom,'fill')
         if(off)put(half,snare,'fill')
       }
       if(i===3){
         if(last)put(t,crash,'crash')
         else{
           put(t,level===0?snare:tom,'fill')
           if(level===2&&off)put(half,snare,'fill')
         }
       }
       continue
     }
     let lane=i%2===1?snare:kick
     if(i===0&&bar>0&&(bar%4===0||bar%8===6))lane=crash
     if(i===2)lane=level===0||pattern===1?hat:pattern===2?tom:kick
     if(i===3&&pattern===2&&bar>0)lane=tom
     if(last&&i===0)lane=kick
     put(t,lane,lane===crash?'crash':'beat')
     if(level===2&&i===0&&bar>0&&lane!==hat)put(t,lane===crash?kick:hat,'double')
     if(off&&(level===2||i===pattern||i===3&&pattern===0))put(half,lane===hat?kick:hat)
   }
 }
 return {...base,drums:true,backing:base.notes,notes,window:tolerance}
}
