// Time, accents and dynamics come from the full arrangement, even on Easy.
const clamp=x=>Math.max(0,Math.min(1,x))
export function performanceMap(chart,buffer,beats=[],style=''){
 const size=500,n=Math.ceil(chart.duration/size)+1
 const loud=new Float32Array(n),hits=new Float32Array(n),levels=new Float32Array(n)
 const wave=buffer?.getChannelData(0)
 for(let i=0;i<n;i++){
  if(!wave){loud[i]=.12;continue}
  const from=Math.floor(i*buffer.sampleRate/2),to=Math.min(wave.length,from+Math.floor(buffer.sampleRate/2))
  let sum=0,count=0
  for(let j=from;j<to;j+=16){sum+=wave[j]*wave[j];count++}
  loud[i]=Math.sqrt(sum/Math.max(1,count))
 }
 const high=Math.max(.035,loud.slice().sort()[Math.floor(.92*n)])
 const accents=[]
 for(const note of chart.part){
  hits[Math.floor(note.t/size)]+=Math.min(1,(note.power||9)/11)
  if(note.lane===1||note.lane===2||note.lane===4)accents.push(note.t)
 }
 for(let i=0;i<n;i++){
  let weight=0,volume=0,density=0
  for(let j=Math.max(0,i-4);j<=Math.min(n-1,i+3);j++){
   const w=5-Math.abs(j-i)
   weight+=w;volume+=w*loud[j];density+=w*hits[j]
  }
  const intensity=clamp(volume/(weight*high))
  const drive=clamp(density/weight/2.4)*.63+clamp((60000/chart.beat-72)/68)*.37
  levels[i]=clamp(intensity*(.26+drive*.96)*(style==='calm'?.58:style==='party'?1.25:1))
 }
 function after(array,t){
  let a=0,b=array.length
  while(a<b){const m=(a+b)>>1;if(array[m]<=t)a=m+1;else b=m}
  return a
 }
 return t=>{
  const index=after(beats,t),last=beats[index-1],next=beats[index]
  const phase=index?index-1+(t-last)/(next===undefined?chart.beat:next-last):(t-(beats[0]||0))/chart.beat
  const i=Math.max(0,Math.floor(t/size)),v=t/size-i
  const energy=t<0?0:(levels[i]||0)*(1-v)+(levels[i+1]||0)*v
  const age=t-accents[after(accents,t)-1]
  return {phase,energy,pulse:age>=0?Math.exp(-age/135):0}
 }
}
